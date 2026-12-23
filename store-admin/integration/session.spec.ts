import { verifyHttps } from "./https";
import { verifyDashboard } from "./dashboard";
import { verifyCatalog } from "./catalog";
import { verifyOrders } from "./orders";
import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { execFileSync, spawn } from "node:child_process";
import { resolve } from "node:path";

const origin = "http://localhost:18003";
const cwd = resolve(process.cwd(), "../store-api");
const env = {
  ...process.env, STAFF_WRITE_PERMISSIONS:"catalog,inventory,fulfillment,finance", APP_ENV: "local", APP_DEBUG: "false", APP_URL: origin,
  FRONTEND_URL: "http://localhost:3193", ADMIN_URL: "http://localhost:3194",
  SANCTUM_STATEFUL_DOMAINS: "localhost:3194,localhost:3193",
  DB_DATABASE: "ecomart_test", DB_URL: "", SESSION_DRIVER: "database",
  SESSION_COOKIE: "admin-integration", SESSION_DOMAIN: "null", SESSION_SECURE_COOKIE: "false",
  CACHE_PREFIX: randomUUID(), BKASH_SANDBOX_ENABLED: "false",
};
function artisan(...args: string[]) {
  execFileSync("php", ["artisan", ...args], {cwd, env});
}
function database(script: string, ...args: string[]) {
  return execFileSync("php", ["-r", String.raw`
    require "vendor/autoload.php";
    $app = require "bootstrap/app.php";
    $app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
    $db = $app["db"]->connection();
    if ($db->getDatabaseName() !== "ecomart_test") throw new RuntimeException("Expected test DB");
  ` + script, ...args], {cwd, env, encoding: "utf8"});
}

test("Sanctum staff and shopper sessions stay distinct", async ({page, request, browser}) => {
  test.setTimeout(210000);
  artisan("config:clear");
  database("");
  artisan("migrate");
  artisan("db:seed", "--class=CatalogSeeder");
  const email = randomUUID() + "@example.test";
  const shopper = randomUUID() + "@example.test";
  const password = randomUUID();
  const pack = JSON.parse(database(String.raw`
    foreach ([$argv[1] => 'fulfillment', $argv[2] => 'customer'] as $email => $role) {
      App\Models\User::factory()->create(['email'=>$email,'password'=>$argv[3],'role'=>$role]);
    }
    echo json_encode($db->table("variants")->where("stock",">",0)->where("position",0)->first());
  `, email, shopper, password));
  const server = spawn("php", ["-S","localhost:18003","-t","public"], {cwd,env,stdio:"ignore"});
  try {
    await expect.poll(async () => {
      if (server.exitCode !== null) throw new Error("Could not start Laravel");
      return request.get(origin + "/up").then(r => r.status()).catch(() => 0);
    }).toBe(200);
    await page.goto("/orders");
    await expect(page.getByLabel("Email address")).toBeVisible();

    const post = (path: string, data: object, csrf = true) => page.evaluate(async ({origin,path,data,csrf}) => {
      await fetch(origin + "/sanctum/csrf-cookie", {credentials:"include"});
      const token = document.cookie.split("; ").find(c => c.startsWith("XSRF-TOKEN="))?.slice(11);
      const response = await fetch(origin + "/api/" + path, {
        method:"POST", credentials:"include", body:JSON.stringify(data),
        headers: {Accept:"application/json","Content-Type":"application/json",
          ...(csrf ? {"X-XSRF-TOKEN":decodeURIComponent(token ?? "")} : {})},
      });
      return {status: response.status, data: (await response.json()).data};
    }, {origin,path,data,csrf});
    const credentials = {email,password};
    expect((await post("staff/login", credentials, false)).status).toBe(419);
    expect((await post("staff/login", {email: shopper,password})).status).toBe(401);
    const cart = await post("cart/items", {product_id:pack.product_id, variant_id:pack.id, quantity:1});
    expect(cart.status).toBe(200);
    const staffSessionCount = () => database('echo $db->table("sessions")->whereNotNull("user_id")->where("user_id",$db->table("users")->where("email",$argv[1])->value("id"))->count();', email);
    const login = async () => {
      await page.goto("/orders");
      await page.getByLabel("Email address").fill(email);
      await page.getByLabel("Password", {exact:true}).fill(password);
      await page.getByRole("button",{name:"Sign in",exact:true}).click();
      await expect(page.getByRole("heading",{name:"Orders", exact:true})).toBeVisible();
    };
    const logout = async () => {
      await page.getByRole("button",{name:"Sign out"}).click();
      await page.getByRole("dialog").getByRole("button",{name:"Sign out"}).click();
      await expect(page.getByLabel("Email address")).toBeVisible();
    };
    const guestId = database(`
      $key = $db->table("carts")->where("id",$argv[1])->value("guest_key");
      foreach ($db->table("sessions")->whereNull("user_id")->get() as $session) {
        if (str_contains(base64_decode($session->payload), $key)) echo $session->id;
      }
    `, String(cart.data.id));
    expect(guestId).toBeTruthy();
    await login();
    expect(staffSessionCount()).toBe("1");
    expect((await post("login", {email: shopper, password})).status).toBe(409);
    expect(database('echo $db->table("sessions")->where("id",$argv[1])->count();',guestId)).toBe("0");
    expect(database('echo $db->table("carts")->where("id",$argv[1])->whereNull("user_id")->whereNotNull("guest_key")->count();',String(cart.data.id))).toBe("1");
    expect(database('echo $db->table("cart_items")->where("cart_id",$argv[1])->sum("quantity");',String(cart.data.id))).toBe("1");
    await page.reload();
    await expect(page.getByRole("heading",{name:"Orders", exact:true})).toBeVisible();
    await logout();
    expect(staffSessionCount()).toBe("0");
    expect((await post("login",{email:shopper,password})).status).toBe(200);
    expect((await post("staff/login", credentials)).status).toBe(409);
    await page.reload();
    await expect(page.getByText("Staff access required")).toBeVisible();
    await logout();
    await login();
    await verifyOrders(page, browser, shopper, password, database);
    await verifyCatalog(page, browser, email, artisan, database);
    artisan("store:role",email,"admin");
    await verifyDashboard(page);
    artisan("store:role",email,"customer");
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(page.getByText("Staff access required")).toBeVisible();
  } finally {
    server.kill();
  }
});

test("simulated bKash cancellation and interrupted refund reconcile exactly once",async ({page,request,browser})=>{
  test.setTimeout(90000);
  artisan("config:clear");
  database("");
  artisan("migrate");
  const password=randomUUID();
  const buyer=randomUUID()+"@example.test";
  const operator=randomUUID()+"@example.test";
  const finance=randomUUID()+"@example.test";
  const [product,pack]=JSON.parse(database(String.raw`
    foreach ([$argv[1]=>'customer',$argv[2]=>'fulfillment',$argv[3]=>'finance'] as $email=>$role) {
      App\Models\User::factory()->create(['name'=>'Test staff','email'=>$email,'password'=>$argv[4],'role'=>$role]);
    }
    $product=$db->table('products')->insertGetId([
      'slug'=>$argv[5], 'name'=>'Refund fixture','description'=>'Sample','published'=>true,
    ]);
    $pack=$db->table('variants')->insertGetId([
      'product_id'=>$product,'sku'=>$argv[5],'name'=>'Pack','value'=>'100 g','position'=>0,'price_minor'=>52250,'stock'=>2,
    ]);
    echo json_encode([$product,$pack]);
  `,buyer,operator,finance,password,randomUUID())) as number[];

  const server=spawn("php",["-S","localhost:18003","-t","public","tests/Browser/bkash.php"],{
    cwd,stdio:"ignore",env:{
      ...env,CACHE_STORE:"database",CACHE_PREFIX:randomUUID(),APP_URL:"https://api.example.test",
      STORE_SHIPPING_MINOR:"0",STORE_DISCOUNT_BPS:"0",STORE_TAX_BPS:"0",
      BKASH_SANDBOX_ENABLED:"true",BKASH_USERNAME:"fixture",BKASH_PASSWORD:"fixture",
      BKASH_APP_KEY:"fixture",BKASH_APP_SECRET:"fixture",SIMULATE_REFUND_TIMEOUT:"1",
    },
  });
  const shipping = await browser.newPage({baseURL:env.ADMIN_URL});
  const customer = await browser.newPage({baseURL:env.ADMIN_URL});
  try {
    await expect.poll(async()=>{
      if(server.exitCode!==null) throw new Error("Could not start the isolated simulator");
      return request.get(origin+"/up").then(r=>r.status()).catch(()=>0);
    }).toBe(200);
    await customer.goto("/login");
    await expect(customer.getByLabel("Email address")).toBeVisible();
    const post = (tab:typeof page,path:string,body:object) => tab.evaluate(async ({origin,path,body})=>{
      await fetch(origin+"/sanctum/csrf-cookie",{credentials:"include"});
      const token=document.cookie.split("; ").find(c=>c.startsWith("XSRF-TOKEN="))?.slice(11);
      const response=await fetch(origin+"/api/"+path,{
        credentials:"include",method:"POST",body:JSON.stringify(body),
        headers:{Accept:"application/json","Content-Type":"application/json",
          "X-XSRF-TOKEN":decodeURIComponent(token ?? ""),"Idempotency-Key":crypto.randomUUID()},
      });
      const json=await response.json();
      return {status:response.status,id:json.data?.id,quote:json.data?.quote_id};
    },{origin,path,body});
    expect((await post(customer,"login",{email:buyer,password})).status).toBe(200);
    expect((await post(customer,"cart/items",{product_id:product,variant_id:pack,quantity:1})).status).toBe(200);
    const quote=await post(customer,"checkout/quote",{});
    expect(quote.status).toBe(200);
    const order=await post(customer,"orders",{quote_id:quote.quote,name:"Buyer",email:buyer,address:"Sample road"});
    expect(order.status).toBe(201);
    const id=order.id;
    const stock=()=>database('echo $db->table("variants")->where("id",$argv[1])->value("stock");',String(pack));
    expect(stock()).toBe("1");
    const login=async(tab:typeof page,email:string,path:string)=>{
      await tab.goto(path);
      await tab.getByLabel("Email address").fill(email);
      await tab.getByLabel("Password",{exact:true}).fill(password);
      await tab.getByRole("button",{name:"Sign in",exact:true}).click();
      await expect(tab).toHaveURL(path);
    };
    await login(page,finance,"/payments");
    await page.getByLabel("Order ID").fill(String(id));
    await page.getByRole("button",{name:"Apply"}).click();
    await expect(page).toHaveURL("/payments?id="+id);
    await page.getByText("Order #"+id,{exact:true}).click();
    await expect(page.getByText(/No provider transaction/)).toBeVisible();
    expect((await post(customer,"orders/"+id+"/bkash",{})).status).toBe(200);
    await page.getByRole("button",{name:"Refresh",exact:true}).click();
    await page.getByText("Reconcile payment").click();
    await expect(page.getByText("Paid",{exact:true})).toBeVisible();
    await expect(page.getByText("Review refund")).toHaveCount(0);

    await login(shipping,operator,"/orders/"+id);
    await shipping.getByRole("button",{name:"Cancel order"}).click();
    await shipping.getByLabel("Reason").fill("Duplicate order");
    await shipping.getByText("Confirm cancellation").click();
    await expect(shipping.getByText("Refund due",{exact:true})).toBeVisible();
    expect(stock()).toBe("2");
    expect((await post(shipping,"staff/orders/"+id+"/refund",{reason:"Denied"})).status).toBe(403);
    await page.reload();
    await page.getByLabel("Refund reason").fill("Duplicate order");
    await page.getByText("Review refund").click();
    const dialog=page.getByRole("dialog");
    await expect(dialog).toContainText("BDT ৳522.50");
    await dialog.getByText("Confirm full refund").click();
    await expect(page.getByText(/result is uncertain/)).toBeVisible();
    await expect(page.getByText("Refunding",{exact:true})).toBeVisible();
    await page.getByText("Reconcile refund").click();
    await expect(page.getByText("Refunded",{exact:true})).toBeVisible();
    await page.reload();
    await expect(page.getByText("Refunded",{exact:true})).toBeVisible();
    expect(stock()).toBe("2");
    expect(database('echo $db->table("stock_adjustments")->where("variant_id",$argv[1])->count();',String(pack))).toBe("1");
    expect(database('echo $db->table("staff_actions")->where("action","refund")->where("subject_id",$argv[1])->count();',String(id))).toBe("1");
    artisan("store:role",finance,"admin");
    await page.goto("/audit?subject_id="+id+"&subject_type=Order");
    const actorId=(email:string)=>database('echo $db->table("users")->where("email",$argv[1])->value("id");',email);
    await expect(page.locator("summary").filter({hasText:"Order cancelled"})).toContainText("Staff #"+actorId(operator));
    const refund=page.locator("details").filter({hasText:"Refund submitted"});
    await expect(refund.locator("summary")).toContainText("Staff #"+actorId(finance));
    await refund.locator("summary").click();
    await expect(refund.getByText("BDT ৳522.50")).toBeVisible();
    await expect(page.locator("summary").filter({hasText:"Refund confirmed"})).toHaveCount(1);
    await expect(page.locator("summary").filter({hasText:"Payment reconciled"})).toHaveCount(1);
    expect(database('echo $db->table("bkash_payments")->where("order_id",$argv[1])->whereNotNull("refund_id")->count();',String(id))).toBe("1");
  } finally {
    server.kill();
    await shipping.close();
    await customer.close();
  }
});

test("HTTPS origins, secure Sanctum cookies and read-only deployment",async({browser})=>{
  artisan("config:clear");
  database("");
  artisan("migrate");
  const email=randomUUID()+"@example.test";
  const password=randomUUID();
  database(String.raw`
    App\Models\User::factory()->create(['email'=>$argv[1],'password'=>$argv[2],'role'=>'admin']);
  `,email,password);
  await verifyHttps(browser,cwd,env,email,password);
});
