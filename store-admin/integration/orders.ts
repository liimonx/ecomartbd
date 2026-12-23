import {expect, type Page, type Browser} from "@playwright/test";

export async function verifyOrders(page: Page, browser: Browser, email: string, password: string,
  database: (script: string, ...args: string[]) => string) {
  // Create two receipts via the same quote, stock and snapshot services as checkout.
  const [id, second, variant, initial] = JSON.parse(database(String.raw`
    $buyer = App\Models\User::where('email',$argv[1])->firstOrFail();
    $cart = App\Models\Cart::firstOrCreate(['user_id'=>$buyer->id]);
    $pack = App\Models\Variant::where('stock','>=',2)->orderByDesc('stock')->firstOrFail();
    $orders = [];
    foreach ([1,2] as $i) {
      app(App\Services\CartService::class)->add($cart,$pack->product_id,$pack->id,1);
      $quote = app(App\Services\CheckoutQuote::class)->issue($buyer);
      $orders[] = app(App\Services\PlaceOrder::class)->handle($buyer,(string) Illuminate\Support\Str::uuid(),
        ['name'=>'Test Buyer','address'=>'Example Road, Dhaka','email'=>$argv[1]],$quote['quote_id'])->id;
    }
    echo json_encode([...$orders, $pack->id, $pack->stock]);
  `, email)) as number[];

  const shopper = await browser.newPage();
  try {
    await shopper.goto("http://localhost:3193/login?returnTo=/orders/" + id);
    await shopper.locator("#email").fill(email);
    await shopper.locator("#password").fill(password);
    await shopper.locator('button[type="submit"]').click();
    await expect(shopper.getByText("Unfulfilled",{exact:true})).toBeVisible({timeout:30000});

    await page.getByLabel("Order ID").fill(String(id));
    await page.getByRole("combobox",{name:"Fulfillment"}).selectOption("unfulfilled");
    await page.getByRole("button",{name:"Apply"}).click();
    await expect(page.getByText("1 order",{exact:true})).toBeVisible();
    await page.getByText("Order #" + id,{exact:true}).click();
    await expect(page.getByText(/Example Road/)).toHaveCount(0);
    await page.getByText("Show shipping contact").click();
    await expect(page.getByText(/Example Road/)).toBeVisible();
    async function transition(action: string, tracking?: string) {
      await page.getByRole("button",{name: action, exact:true}).click();
      const dialog = page.getByRole("dialog");
      if (tracking) await dialog.getByLabel("Tracking number").fill(tracking);
      await dialog.getByLabel("Reason").fill("Verified in integration test");
      await dialog.getByRole("button",{name:/^Confirm/}).click();
      await expect(dialog).toHaveCount(0);
    }
    await transition("Mark packed");
    await transition("Mark shipped","TEST-TRACK-47");
    await expect(page.getByText("TEST-TRACK-47")).toBeVisible();
    await expect(page.getByText("Cancel order")).toHaveCount(0);
    await shopper.reload();
    await expect(shopper.getByText("Tracking number: TEST-TRACK-47")).toBeVisible();
    await expect(shopper.getByText("Shipped",{exact:true})).toBeVisible();
    await transition("Mark delivered");
    await expect(page.getByText("Completed",{exact:true})).toBeVisible();
    await page.goto("/orders/" + second);
    await transition("Cancel order");
    await expect(page.getByText("Void",{exact:true})).toBeVisible();
    const repeat = await page.evaluate(async orderId => {
      const token = document.cookie.split("; ").find(c => c.startsWith("XSRF-TOKEN="))?.slice(11);
      const response = await fetch("http://localhost:18003/api/staff/orders/" + orderId + "/fulfillment", {
        credentials:"include", method:"PATCH", body: JSON.stringify({status:"cancelled",reason:"Duplicate request"}),
        headers: {Accept:"application/json","Content-Type":"application/json","X-XSRF-TOKEN":decodeURIComponent(token ?? "")},
      });
      return response.status;
    }, second);
    expect(repeat).toBe(200);
    expect(Number(database('echo $db->table("variants")->where("id",$argv[1])->value("stock");',String(variant)))).toBe(initial - 1);
  } finally {
    await shopper.close();
  }
}
