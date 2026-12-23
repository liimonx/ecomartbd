import { expect, type Browser, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";

export async function verifyCatalog(page:Page, browser:Browser, email:string,
  artisan:(...args:string[])=>void, database:(script:string,...args:string[])=>string) {
  const slug = "sample-" + randomUUID();
  const sku = slug.toUpperCase() + "-250G";
  const packId = database(String.raw`
    $id = $db->table('products')->insertGetId([
      'slug'=>$argv[1],'name'=>'Test dates','description'=>'Sample only','published'=>false,
    ]);
    $db->table('product_images')->insert([
      'product_id'=>$id,'position'=>0,'path'=>'/food/medjool-dates.webp',
    ]);
    echo $db->table('variants')->insertGetId([
      'product_id'=>$id,'sku'=>$argv[2],'name'=>'Pack size','value'=>'250 g',
      'stock'=>4,'position'=>0,'price_minor'=>58000,'regular_price_minor'=>60000,
    ]);
  `,slug,sku);
  artisan("store:role",email,"catalog");
  await page.goto("/products");
  await page.getByRole("searchbox").fill(sku);
  await page.getByRole("combobox",{name:"Visibility"}).selectOption("hidden");
  await page.getByRole("button",{name:"Apply"}).click();
  await expect(page).toHaveURL("/products?q=" + sku + "&visibility=hidden");
  await page.getByRole("link",{name:"Test dates",exact:true}).click();
  await page.getByRole("button",{name:/Edit product/}).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Product name").fill("Fresh sample dates");
  await dialog.getByLabel("Description").fill("Example catalog update.");
  await dialog.getByLabel("Published on storefront").check();
  await dialog.getByLabel("Reason").fill("Ready for sale");
  await dialog.getByText("Save changes").click();
  await expect(page.getByRole("heading",{name:"Fresh sample dates"})).toBeVisible();
  await expect(page.getByText("Published",{exact:true})).toBeVisible();
  const customer = await browser.newPage();
  try {
    await customer.goto("http://localhost:3193/products/" + slug,{timeout:60000});
    const main = customer.getByRole("main");
    await expect(main).toContainText("Fresh sample dates");
    await expect(main).toContainText("৳580.00");
    await page.getByRole("button",{name:/Edit price/}).click();
    await dialog.getByLabel("Selling price").fill("599.05");
    await dialog.getByLabel("Regular price").clear();
    await dialog.getByLabel("Reason").fill("End promotion");
    await dialog.getByText("Save changes").click();
    await expect(page.getByText("৳599.05")).toBeVisible();
    await customer.reload();
    await expect(main).toContainText("৳599.05");
    await expect(main).not.toContainText("৳600.00");
  } finally {
    await customer.close();
  }

  artisan("store:role",email,"inventory");
  const stale = await page.context().newPage();
  try {
    for (const tab of [page,stale]) {
      await tab.goto("/inventory?q=" + sku);
      await tab.getByRole("button",{name:"Adjust stock for " + sku}).click();
      await tab.getByLabel("Quantity change").fill(tab === page ? "-1" : "+2");
      await tab.getByLabel("Reason").fill("Recount");
      await expect(tab.locator("output")).toContainText("Current stock 4");
    }
    await page.getByText("Confirm adjustment").click();
    await expect(page.getByText("3 in stock")).toBeVisible();
    await stale.getByText("Confirm adjustment").click();
    await expect(stale.getByText(/changed. Review/)).toBeVisible();
    await expect(stale.getByText("3 in stock")).toBeVisible();
    expect(database('echo $db->table("stock_adjustments")->where("variant_id",$argv[1])->count();',packId)).toBe("1");
  } finally {
    await stale.close();
  }
}
