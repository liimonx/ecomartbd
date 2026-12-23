import { test, expect, type Page } from "@playwright/test";

async function checkAccessibility(page: Page) {
  await page.addScriptTag({path: require.resolve("axe-core/axe.min.js")});
  const issues = await page.evaluate(async () => {
    const axe = (window as typeof window & {axe: typeof import("axe-core")}).axe;
    const result = await axe.run();
    return result.violations.map(v => [v.id, v.nodes.map(n => n.target)]);
  });
  expect(issues).toEqual([]);
}

const roles = {
  admin: ["catalog", "inventory", "fulfillment", "finance", "staff-orders", "audit"],
  catalog: ["catalog"], inventory: ["inventory"], fulfillment: ["fulfillment", "staff-orders"],
  finance: ["finance", "staff-orders"],
};
type Role = keyof typeof roles;
const event = {id:8,user_id:21,subject_type:"Variant",subject_id:7,action:"pricing",created_at:"2026-12-22T20:10:00Z"};
const dashboard = {counts:{hidden_products:2,out_of_stock:4,awaiting_packing:26,awaiting_shipment:6,unresolved_payments:3,refunds_due:0},
  as_of:"2026-12-23T07:10:00Z",recent:[event,{...event,id:7,action:"inventory"}]};
async function mock(page: Page, initial?: Role) {
  const session = { role: initial, denied: false, offline: false };
  await page.route("https://api.ecomart.test/**", async route => {
    const headers = {
      "Access-Control-Allow-Origin": "http://127.0.0.1:3195",
      "Access-Control-Allow-Credentials": "true",
      "Access-Control-Allow-Headers": "Content-Type, X-XSRF-TOKEN",
      "Access-Control-Allow-Methods": "POST, GET, PATCH",
    };
    if (route.request().method() === "OPTIONS") return route.fulfill({headers, status: 204});
    if (session.offline) return route.abort();
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/staff/login" && route.request().postDataJSON().password === "valid") session.role = "finance";
    if (path === "/api/logout") session.role = undefined;
    const role = session.role;
    if (!role || session.denied) return route.fulfill({headers, status: session.denied ? 403 : path.includes("csrf") ? 204 : 401});
    if (path === "/api/staff/overview") return route.fulfill({headers,json:{data:dashboard}});
    if (path === "/api/staff/orders") return route.fulfill({headers, json: {data: [], meta: {current_page: 1, last_page: 1, per_page: 20, total: 0}}});
    await route.fulfill({headers, json: {data: {id: 1, name: "Sam Ahmed", email: "sam@example.test", role, abilities: roles[role], write_abilities: roles[role].filter(a => !["staff-orders","audit"].includes(a))}}});
  });
  return session;
}

for (const [role, links] of Object.entries({
  catalog:["/products?visibility=hidden"],inventory:["/inventory?stock=out"],
  fulfillment:["/orders?status=confirmed&fulfillment_status=unfulfilled","/orders?status=confirmed&fulfillment_status=packed"],
  finance:["/payments?payment_status=unresolved","/payments?payment_status=refund_due"],admin:[],
})) {
  test(role+" scoped overview",async ({page})=>{
    await mock(page,role as Role);
    await page.goto("/");
    const cards=page.locator(".metrics a");
    await expect(cards).toHaveCount(role==="admin" ? 6 : links.length);
    await expect(page.locator("nav a:visible")).toHaveCount(role==="admin" ? 6 : role==="finance" ? 3 : 2);
    if(role==="admin"){
      await expect(page.getByText("Recent activity")).toBeVisible();
      await page.screenshot({path:test.info().outputPath("dashboard.png"),fullPage:true});
      await checkAccessibility(page);
    } else {
      expect(await cards.evaluateAll(nodes=>nodes.map(node=>node.getAttribute("href")))).toEqual(links);
      await expect(page.getByText("Recent activity")).toHaveCount(0);
      await page.goto("/audit");
      await expect(page.getByText("Access denied")).toBeVisible();
      await expect(page.getByText("Your access")).toHaveCount(0);
    }
  });
}

test("keyboard sign in, permitted return, mobile navigation, revocation and logout", async ({page}) => {
  const session = await mock(page);
  await page.goto("/orders");
  await expect(page.getByLabel("Email address")).toBeVisible();
  await page.screenshot({path: test.info().outputPath("login.png")});
  await page.setViewportSize({width: 375, height: 812});
  await page.screenshot({path: test.info().outputPath("mobile.png")});
  await checkAccessibility(page);
  await page.getByLabel("Email address").fill("sam@example.test");
  const password = page.getByLabel("Password", {exact: true});
  await password.fill("invalid");
  await password.press("Enter");
  await expect(page.locator("form").getByRole("alert")).toContainText("Check your email");
  await password.fill("valid");
  await password.press("Enter");
  await expect(page).toHaveURL("/orders");
  await expect(page.getByText(/read-only/)).toBeVisible();
  await page.getByLabel("Open menu").click();
  await page.keyboard.press("Escape");
  await expect(page.getByLabel("Open menu")).toBeFocused();
  await page.getByLabel("Open menu").click();
  await page.getByRole("link", {name: "Payments"}).click();
  await expect(page).toHaveURL("/payments");
  session.denied = true;
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(page.getByText("Staff access required")).toBeVisible();
  await expect(page.getByText("Sam Ahmed")).toHaveCount(0);
  session.denied = false;
  await page.getByRole("button", {name: "Sign out"}).click();
  await page.getByRole("dialog").getByText("Sign out", {exact: true}).click();
  await expect(page.getByLabel("Email address")).toBeVisible();
});

test("offline retry, untrusted return and session expiry", async ({page}) => {
  const session = await mock(page, "catalog");
  session.offline = true;
  await page.goto("/login?returnTo=//example.test");
  await expect(page.getByText("Unable to verify access")).toBeVisible();
  session.offline = false;
  await page.getByText("Try again").click();
  await expect(page).toHaveURL("/");
  session.role = undefined;
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(page.getByLabel("Email address")).toBeVisible();
});

const sample = {
  id: 47, status: "confirmed", payment_method: "bkash", payment_status: "paid",
  fulfillment_status: "unfulfilled", tracking_number: null, created_at: "2026-01-12T08:00:00Z",
  subtotal: "1200.00", total: "1250.00", discount: "50.00", shipping: "100.00", tax: "0.00", currency: "BDT",
  items: [{id: 1, product: {name: "Wildflower Honey"}, variant: {name: "Weight", value: "500 g"}, price: "600.00", quantity: 2}],
};
async function orders(page: Page, role: Role) {
  const session = await mock(page, role);
  const calls = {reads: 0, shipping: 0, writes: 0};
  const order = {...sample};
  await page.route("**/api/staff/orders**", async route => {
    const headers = {
      "Access-Control-Allow-Origin": "http://127.0.0.1:3195",
      "Access-Control-Allow-Credentials": "true",
      "Access-Control-Allow-Headers": "Content-Type, X-XSRF-TOKEN",
      "Access-Control-Allow-Methods": "GET, PATCH",
    };
    const request = route.request();
    if (request.method() === "OPTIONS") return route.fulfill({headers, status: 204});
    const {pathname, searchParams} = new URL(request.url());
    if (pathname.endsWith("/shipping")) {
      calls.shipping++;
      return route.fulfill({headers,json:{data:{id:47,name:"Example Buyer",address:"Private road",email:"buyer@example.test"}}});
    }
    if (request.method() === "PATCH") {
      calls.writes++;
      if (calls.writes === 1) {
        order.fulfillment_status = "packed";
        return route.fulfill({headers,status:409});
      }
      if (calls.writes === 2) return route.fulfill({headers,status:422,json:{errors:{reason:["Explain the change."]}}});
      order.fulfillment_status = "cancelled";
      order.payment_status = "refund_due";
      order.status = "cancelled";
      return route.abort();
    }
    calls.reads++;
    if (pathname.endsWith("/404")) return route.fulfill({headers,status:404});
    if (pathname.endsWith("/orders")) return route.fulfill({headers,json:{
      data:[order], meta:{current_page:Number(searchParams.get("page") || 1),last_page:2,per_page:20,total:21},
    }});
    return route.fulfill({headers,json:{data:order}});
  });
  return {calls, session, order};
}

test("queue filters, pagination and finance privacy", async ({page}) => {
  const {calls} = await orders(page,"finance");
  await page.goto("/orders");
  await page.getByLabel("Order ID").fill("47");
  await page.getByRole("combobox", {name:"Payment",exact:true}).selectOption("paid");
  await page.getByRole("button",{name:"Apply"}).click();
  await expect(page).toHaveURL("/orders?id=47&payment_status=paid");
  await page.getByRole("link",{name:"Next", exact:true}).click();
  await expect(page).toHaveURL("/orders?id=47&payment_status=paid&page=2");
  await page.screenshot({path:test.info().outputPath("queue.png")});
  await checkAccessibility(page);
  await page.getByText("Order #47").click();
  await expect(page.getByText("Wildflower Honey")).toBeVisible();
  await expect(page.getByText("৳1,250.00")).toBeVisible();
  await expect(page.getByText("2 × ৳600.00")).toBeVisible();
  await expect(page.getByText("Show shipping contact")).toHaveCount(0);
  await expect(page.getByRole("button", {name:"Mark packed"})).toHaveCount(0);
  await page.getByText("All orders").click();
  await expect(page).toHaveURL("/orders?id=47&payment_status=paid&page=2");
  expect(calls.shipping).toBe(0);
  await page.goto("/orders/404");
  await expect(page.getByText("Order unavailable.")).toBeVisible();
});

test("mobile fulfillment, private contact, conflicts and uncertain cancellation", async ({page}) => {
  const {calls} = await orders(page,"fulfillment");
  await page.setViewportSize({width:375,height:812});
  await page.goto("/orders/47");
  await expect(page.getByRole("button", {name:"Mark packed"})).toBeVisible();
  expect(calls.shipping).toBe(0);
  await page.getByText("Show shipping contact").click();
  await expect(page.getByText(/Private road/)).toBeVisible();
  await page.getByText("Hide contact").click();
  await expect(page.getByText(/Private road/)).toHaveCount(0);
  await page.screenshot({path:test.info().outputPath("record.png"),fullPage:true});
  await checkAccessibility(page);
  await page.getByRole("button", {name:"Mark packed"}).click();
  await page.getByLabel("Reason").fill("Packed");
  await page.getByRole("button",{name:"Confirm"}).click();
  await expect(page.getByText(/Change rejected/)).toBeVisible();
  await expect(page.getByText("Mark shipped")).toBeVisible();
  await page.getByText("Cancel order").click();
  await expect(page.getByText(/issue a refund separately/)).toBeVisible();
  await page.getByLabel("Reason").fill("Duplicate");
  await page.getByText("Confirm cancellation").click();
  await expect(page.getByText("Explain the change.")).toBeVisible();
  await expect(page.getByLabel("Reason")).toHaveValue("Duplicate");
  await page.getByLabel("Reason").fill("Duplicate order");
  await page.getByText("Confirm cancellation").click();
  await expect(page.getByText(/Could not confirm/)).toBeVisible();
  await expect(page.getByText("Refund due")).toBeVisible();
  expect(calls.writes).toBe(3);
  expect(calls.reads).toBe(3);
});

test("unauthorized direct detail never starts a private read", async ({page}) => {
  const {calls} = await orders(page,"inventory");
  await page.goto("/orders/47");
  await expect(page.getByText("Access denied")).toBeVisible();
  expect(calls.reads).toBe(0);
});

test("in-flight payments, historical currency and staff role changes", async ({page}) => {
  const {order,session} = await orders(page, "fulfillment");
  order.status = "pending_payment";
  order.currency = "USD";
  for (const phase of ["creating", "executing"]) {
    order.payment_status = phase;
    await page.goto("/orders/47");
    await expect(page.getByText(/Payment is processing/)).toBeVisible();
    await expect(page.getByText("$1,250.00")).toBeVisible();
    await expect(page.getByRole("button",{name:"Cancel order"})).toHaveCount(0);
    await expect(page.getByRole("button",{name:"Mark packed"})).toHaveCount(0);
  }
  order.payment_status = "pending";
  await page.getByRole("button",{name:"Refresh"}).click();
  await expect(page.getByRole("button",{name:"Cancel order"})).toBeVisible();
  await page.getByText("Show shipping contact").click();
  await expect(page.getByText(/Private road/)).toBeVisible();
  session.role = "finance";
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(page.getByText(/read-only/)).toBeVisible();
  await expect(page.getByText(/Private road/)).toHaveCount(0);
  await expect(page.getByRole("button",{name:"Cancel order"})).toHaveCount(0);
});

async function catalog(page:Page, role:Role) {
  await mock(page,role);
  const product = {id:12,name:"Medjool Dates",slug:"medjool-dates",description:"Soft dates",published:false,
    images:[],catalog_version:3,variants:[{id:31,name:"Pack size",value:"250 g",sku:"MEDJOOL-DATES-250g",
      stock:3,position:0,price_minor:69900,regular_price_minor:89900,catalog_version:5}]};
  const writes:Record<string,unknown>[] = [];
  let failure = 0;
  await page.route(/\/api\/staff\/(products|variants)/,async route => {
    const headers = {
      "Access-Control-Allow-Origin": "http://127.0.0.1:3195",
      "Access-Control-Allow-Credentials": "true",
      "Access-Control-Allow-Headers": "Content-Type, X-XSRF-TOKEN",
      "Access-Control-Allow-Methods": "GET, PATCH, POST",
    };
    const request=route.request();
    if(request.method()==="OPTIONS") return route.fulfill({headers,status:204});
    const url = new URL(request.url());
    if(request.method() !== "GET") {
      writes.push(request.postDataJSON());
      if(failure) return route.fulfill({headers,status:failure,json:{current_stock:product.variants[0].stock,errors:{reason:["Provide more detail."]}}});
      return route.fulfill({headers,json:{data:{id:url.pathname.includes("variants") ? 31 : 12}}});
    }
    if(url.pathname.endsWith("/12")) return route.fulfill({headers,json:{data:product}});
    const data = url.pathname.endsWith("variants") ? [{...product.variants[0],product}] : [product];
    return route.fulfill({headers,json:{data,meta:{current_page:Number(url.searchParams.get("page") ?? 1),last_page:2,per_page:20,total:21}}});
  });
  return {writes,product,fail:(code:number)=>{failure=code;}};
}

test("catalog filter navigation, versioned publishing and exact sale removal",async ({page})=>{
  const {writes,fail}=await catalog(page,"catalog");
  await page.goto("/products");
  await page.getByRole("searchbox").fill("medjool");
  await page.getByRole("combobox",{name:"Visibility"}).selectOption("hidden");
  await page.getByRole("button",{name:"Apply"}).click();
  await expect(page).toHaveURL("/products?q=medjool&visibility=hidden");
  await page.getByText("Next",{exact:true}).click();
  await expect(page).toHaveURL("/products?q=medjool&visibility=hidden&page=2");
  await page.getByRole("link",{name:"Medjool Dates"}).click();
  await expect(page.getByRole("heading",{name:"Product details"})).toBeVisible();
  await expect(page.getByText("৳699.00")).toBeVisible();
  await page.screenshot({path:test.info().outputPath("product.png")});
  await checkAccessibility(page);
  await page.getByRole("button",{name:/Edit product/}).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Product name").fill("New dates");
  await dialog.getByLabel("Published on storefront").check();
  await dialog.getByLabel("Reason").fill("Restocked");
  fail(422);
  await dialog.getByText("Save changes").click();
  await expect(dialog.getByText("Provide more detail.")).toBeVisible();
  await expect(dialog.getByLabel("Product name")).toHaveValue("New dates");
  fail(409);
  await dialog.getByText("Save changes").click();
  await expect(page.getByText(/changed. Review/)).toBeVisible();
  expect(writes[1]).toMatchObject({published:true,name:"New dates",expected_version:3});
  fail(0);
  await page.getByRole("button",{name:/Edit price/}).click();
  await dialog.getByLabel("Selling price").fill("12.001");
  await dialog.getByLabel("Reason").fill("Sale ended");
  await dialog.getByText("Save changes").click();
  await expect(dialog.getByText(/two decimal places/)).toBeVisible();
  await dialog.getByLabel("Selling price").fill("129.05");
  await dialog.getByLabel("Regular price").fill("129.05");
  await dialog.getByText("Save changes").click();
  await expect(dialog.getByText(/must exceed/)).toBeVisible();
  await dialog.getByLabel("Regular price").clear();
  await dialog.getByText("Save changes").click();
  await expect(dialog).toHaveCount(0);
  expect(writes[2]).toEqual({expected_version:5,price_minor:12905,regular_price_minor:null,reason:"Sale ended"});
  await page.getByRole("link",{name:"All products"}).click();
  await expect(page).toHaveURL("/products?q=medjool&visibility=hidden&page=2");
});

test("mobile stock preview, conflict reload and explicit second review",async({page})=>{
  const {writes,product,fail}=await catalog(page,"inventory");
  await page.setViewportSize({width:360,height:800});
  await page.goto("/products/12");
  await expect(page.getByText("Access denied")).toBeVisible();
  await page.goto("/inventory");
  const adjust=page.getByRole("button",{name:/Adjust stock/});
  await expect(adjust).toBeVisible();
  await page.screenshot({path:test.info().outputPath("inventory.png"),fullPage:true});
  await checkAccessibility(page);
  await adjust.click();
  const dialog=page.getByRole("dialog");
  await dialog.getByLabel("Reason").fill("Stock count");
  for(const bad of ["0","-4","1.1","2147483647"]) {
    await dialog.getByLabel("Quantity change").fill(bad);
    await dialog.getByText("Confirm adjustment").click();
    await expect(dialog.getByText(/nonzero/)).toBeVisible();
  }
  expect(writes).toHaveLength(0);
  await dialog.getByLabel("Quantity change").fill("-2");
  await expect(dialog.locator("output")).toContainText("New stock 1");
  product.variants[0].stock=9;
  fail(409);
  await dialog.getByText("Confirm adjustment").click();
  await expect(page.getByText("9 in stock")).toBeVisible();
  await expect(page.getByText(/new stock count of 9/)).toBeVisible();
  await expect(dialog).toHaveCount(0);
  expect(writes).toEqual([{expected_stock:3,delta:-2,reason:"Stock count"}]);
  fail(0);
  await adjust.click();
  await expect(dialog.getByLabel("Quantity change")).toHaveValue("");
  await dialog.getByLabel("Quantity change").fill("+1");
  await dialog.getByLabel("Reason").fill("New delivery");
  await dialog.getByText("Confirm adjustment").click();
  await expect(dialog).toHaveCount(0);
  expect(writes[1]).toEqual({expected_stock:9,delta:1,reason:"New delivery"});
});

async function finance(page:Page, role:Role = "finance") {
  await mock(page,role);
  const record = {
    ...sample, status:"cancelled",payment_status:"refund_due", fulfillment_status:"cancelled",
    action:"refund" as string|null, updated_at:sample.created_at,
  };
  const calls = {reads:0,posts:[] as {path:string;body:unknown}[],invalid:false};
  await page.route(/\/api\/staff\/(payments|orders\/47\/)/,async route => {
    const headers = {
      "Access-Control-Allow-Origin":"http://127.0.0.1:3195",
      "Access-Control-Allow-Credentials":"true",
      "Access-Control-Allow-Headers":"Content-Type, X-XSRF-TOKEN",
      "Access-Control-Allow-Methods":"GET, POST",
    };
    const request = route.request();
    if (request.method()==="OPTIONS") return route.fulfill({headers,status:204});
    const {pathname:path,searchParams} = new URL(request.url());
    if (request.method()==="GET") {
      calls.reads++;
      if (path.endsWith("/payments")) return route.fulfill({headers,json:{
        data:[record,{...record,id:48,payment_method:"test",payment_status:"unpaid",status:"confirmed"}],
        meta:{current_page:Number(searchParams.get("page") ?? 1),last_page:2,per_page:20,total:22},
      }});
      return route.fulfill({headers,json:{data:record}});
    }
    calls.posts.push({path,body:request.postDataJSON()});
    if (calls.invalid) return route.fulfill({headers,status:422,json:{errors:{reason:["Please explain the refund."]}}});
    if (path.endsWith("/refund")) {
      record.payment_status = "refunding";
      record.action = "reconcile";
      return route.abort();
    }
    record.payment_status = record.payment_status === "refunding" ? "refunded" : "paid";
    record.action = null;
    return route.fulfill({headers,json:{data:record}});
  });
  return {calls,record};
}

test("finance filters, private detail, refund review and recovery",async ({page}) => {
  const {calls} = await finance(page);
  await page.goto("/payments");
  await expect(page.getByRole("cell",{name:"Test",exact:true})).toBeVisible();
  await page.screenshot({path:test.info().outputPath("payments.png")});
  await checkAccessibility(page);
  await page.getByRole("combobox",{name:"Payment status"}).selectOption("refund_due");
  await page.getByRole("button",{name:"Apply"}).click();
  await expect(page).toHaveURL("/payments?payment_status=refund_due");
  await page.getByRole("link",{name:"Next",exact:true}).click();
  await expect(page).toHaveURL("/payments?payment_status=refund_due&page=2");
  await page.getByText("Order #47").click();
  await page.setViewportSize({width:375,height:812});
  await page.getByLabel("Refund reason").fill("   ");
  await page.getByText("Review refund").click();
  await expect(page.getByText(/Enter a reason/)).toBeVisible();
  await page.getByLabel("Refund reason").fill("Duplicate order");
  await page.getByText("Review refund").click();
  const dialog=page.getByRole("dialog");
  await expect(dialog).toContainText("#47");
  await expect(dialog).toContainText("BDT ৳1,250.00");
  await expect(dialog).toContainText("Duplicate order");
  await page.screenshot({path:test.info().outputPath("refund.png")});
  await checkAccessibility(page);
  await page.keyboard.press("Escape");
  expect(calls.posts).toHaveLength(0);
  calls.invalid=true;
  await page.getByText("Review refund").click();
  await dialog.getByText("Confirm full refund").click();
  await expect(page.getByText("Please explain the refund.")).toBeVisible();
  await expect(page.getByLabel("Refund reason")).toHaveValue("Duplicate order");
  calls.invalid=false;
  await page.getByText("Review refund").click();
  await dialog.getByText("Confirm full refund").click();
  await expect(page.getByText(/result is uncertain/)).toBeVisible();
  await expect(page.getByText("Reconcile refund")).toBeVisible();
  await expect(page.getByText("Review refund")).toHaveCount(0);
  expect(calls.posts).toHaveLength(2);
  expect(calls.posts[1]).toEqual({path:"/api/staff/orders/47/refund",body:{reason:"Duplicate order"}});
  await page.getByText("Reconcile refund").click();
  await expect(page.getByText("Refunded",{exact:true})).toBeVisible();
  expect(calls.posts[2]).toEqual({path:"/api/staff/orders/47/reconcile",body:{}});
  await page.getByRole("link",{name:"Payments"}).click();
  await expect(page).toHaveURL("/payments?payment_status=refund_due&page=2");
});

test("only eligible transactions offer finance actions",async ({page}) => {
  const {record,calls} = await finance(page);
  record.payment_method="test";
  await page.goto("/payments/47");
  await expect(page.getByText(/Test order/)).toBeVisible();
  await expect(page.getByText("Review refund")).toHaveCount(0);
  record.payment_method="bkash";
  record.status="pending_payment";
  record.payment_status="creating";
  record.action=null;
  await page.reload();
  await expect(page.getByText(/Checkout is being created/)).toBeVisible();
  record.payment_status="pending";
  await page.reload();
  await expect(page.getByText(/No provider transaction/)).toBeVisible();
  record.action="reconcile";
  record.payment_status="executing";
  await page.getByRole("button",{name:"Refresh",exact:true}).click();
  await page.getByText("Reconcile payment").click();
  await expect(page.getByText("Paid",{exact:true})).toBeVisible();
  expect(calls.posts).toEqual([{path:"/api/staff/orders/47/reconcile",body:{}}]);
});

test("fulfillment cannot open payment detail",async ({page}) => {
  const {calls}=await finance(page,"fulfillment");
  await page.goto("/payments/47");
  await expect(page.getByText("Access denied")).toBeVisible();
  expect(calls.reads).toBe(0);
});

test("mobile audit log keyboard access, differences and filters",async ({page})=>{
  await mock(page,"admin");
  await page.setViewportSize({width:375,height:812});
  await page.route("**/api/staff/audit**",async route=>{
    const current=Number(new URL(route.request().url()).searchParams.get("page") ?? 1);
    await route.fulfill({headers:{"Access-Control-Allow-Origin":"http://127.0.0.1:3195","Access-Control-Allow-Credentials":"true"},
      json:{current_page:current,per_page:30,last_page:2,total:31,data:[
        {...event,reason:"Seasonal offer",before:{price_minor:70000,regular_price_minor:null},after:{price_minor:59905,regular_price_minor:70000,transaction_id:"private reference"}},
      ]}});
  });
  await page.goto("/audit");
  await page.getByLabel("Actor ID").fill("21");
  await page.getByRole("combobox",{name:"Action"}).selectOption("pricing");
  await page.getByLabel("From",{exact:true}).fill("2026-12-23");
  await page.getByLabel("To",{exact:true}).fill("2026-12-22");
  await page.getByText("Apply").click();
  await expect(page.getByText(/Choose an end date/)).toBeVisible();
  await page.getByLabel("To",{exact:true}).fill("2026-12-23");
  await page.getByText("Apply").click();
  const url="/audit?user_id=21&action=pricing&from=2026-12-23&to=2026-12-23";
  await expect(page).toHaveURL(url);
  const summary=page.locator("summary");
  await summary.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Seasonal offer")).toBeVisible();
  await expect(page.getByText("BDT ৳599.05")).toBeVisible();
  await expect(page.getByText(/23 Dec 2026/)).toBeVisible();
  await expect(page.getByText("private reference")).toHaveCount(0);
  await page.screenshot({path:test.info().outputPath("audit.png"),fullPage:true});
  await checkAccessibility(page);
  await page.getByRole("link",{name:"Next",exact:true}).click();
  await expect(page).toHaveURL(url+"&page=2");
});

test("read-only rollout hides editors",async({page})=>{
  const {product}=await catalog(page,"catalog");
  await page.route("**/api/staff/me",route=>route.fulfill({headers:{"Access-Control-Allow-Origin":"http://127.0.0.1:3195","Access-Control-Allow-Credentials":"true"},
    json:{data:{id:1,name:"Reviewer",email:"reviewer@example.test",role:"catalog",abilities:["catalog"],write_abilities:[]}}}));
  await page.goto("/products/"+product.id);
  await expect(page.getByText("Product details")).toBeVisible();
  await expect(page.getByRole("button",{name:/Edit/})).toHaveCount(0);
});

test("revoked admin cannot see a delayed audit response",async ({page})=>{
  const session=await mock(page,"admin");
  let release!:()=>void;
  const blocked=new Promise<void>(resolve=>{release=resolve;});
  await page.route("**/api/staff/audit",async route=>{
    await blocked;
    await route.fulfill({headers:{"Access-Control-Allow-Origin":"http://127.0.0.1:3195","Access-Control-Allow-Credentials":"true"},
      json:{current_page:1,last_page:1,total:1,per_page:30,data:[{...event,reason:"Old session",before:{},after:{}}]}});
  });
  const started=page.waitForRequest("**/api/staff/audit");
  await page.goto("/audit");
  await started;
  session.role="inventory";
  await page.evaluate(()=>window.dispatchEvent(new Event("focus")));
  await expect(page.getByText("Access denied")).toBeVisible();
  release();
  await expect(page.locator("summary")).toHaveCount(0);
  await expect(page.getByText("Old session")).toHaveCount(0);
});
