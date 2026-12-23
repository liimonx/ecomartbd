import {expect, type Page} from "@playwright/test";

export async function verifyDashboard(page:Page) {
  await page.goto("/");
  const cards=page.locator(".metrics a");
  await expect(cards).toHaveCount(6);
  const paths=["orders","orders","variants","products","payments","payments"];
  for (const [index,path] of paths.entries()) {
    const link=cards.nth(index);
    const count=Number((await link.locator("strong").innerText()).replaceAll(",",""));
    const href=await link.getAttribute("href");
    const response=page.waitForResponse(r=>r.url().includes("/api/staff/"+path+"?") && r.request().method()==="GET");
    await link.click();
    await expect(page).toHaveURL(href!);
    const result=await response;
    expect(result.ok()).toBeTruthy();
    expect((await result.json()).meta.total).toBe(count);
    await page.getByRole("link",{name:"Overview",exact:true}).click();
    await expect(cards).toHaveCount(6);
  }
  await page.getByRole("link",{name:"View audit log"}).click();
  await page.getByRole("combobox",{name:"Action"}).selectOption("inventory");
  await page.getByRole("button",{name:"Apply"}).click();
  await expect(page).toHaveURL("/audit?action=inventory");
  const event=page.locator("details").first();
  await event.locator("summary").click();
  await expect(event).toContainText("Recount");
  await expect(event.locator("td")).toHaveText(["4","3"]);
}
