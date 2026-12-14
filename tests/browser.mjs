import { demoLogin } from "../lib/demo-login.mjs";
import { chromium } from "playwright-core";
import { openStore } from "../lib/store.mjs";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  p.setDefaultTimeout(6000);
  p.on("pageerror", (e) => console.log(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 180));
  });
  await p.request.post("http://127.0.0.1:3140/api/session", {
    data: demoLogin,
  });
  await p.goto("http://127.0.0.1:3140/");
  await p.waitForTimeout(1200);
  console.log((await p.locator("body").innerText()).slice(0, 200));
  await p.screenshot({ path: "/tmp/fm.png" });
  await p.locator(".card").first().waitFor();
  await p.setViewportSize({ width: 360, height: 800 });
  await p.screenshot({ path: "/tmp/fmm.png" });
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= 360));
  await p.setViewportSize({ width: 1440, height: 960 });
  const db = openStore(":memory:");
  await p.route("**/api", (route) =>
    route.fulfill({
      json:
        route.request().method() === "GET"
          ? db.snapshot()
          : db.save(route.request().postDataJSON()),
    }),
  );
  await p.reload();
  const click = (t) => p.getByText(t, { exact: true }).first().click();
  const fill = (t, v) => p.getByLabel(t).first().fill(v);
  await p.locator(".card").first().click();
  await p.locator('nav a[href="#/grocery/partners"]').click();
  await click("Add vendor");
  await fill("Name", "Demo vendor");
  await fill("Service area", "Test");
  await fill("Mobile number", "9876543210");
  await click("Create application");
  await click("Demo vendor");
  await click("Approve");
  await click("Coupons");
  await click("Add coupon");
  await fill("Coupon code", "TEST");
  await fill("Discount", "10");
  await fill("Minimum", "200");
  await fill("Valid through", "2099-01-01");
  await click("Create coupon");
  await click("TEST");
  await click("Pause");
  await click("Map coverage");
  await click("Add zone");
  await fill("Name", "Gariahat South");
  await p.locator("dialog .leaflet-container").waitFor();
  await click("Create zone");
  await click("Commissions");
  await p.locator("tbody tr").first().click();
  await fill("Commission (%)", "13");
  await click("Save changes");
  await p.locator('nav a[href="#/grocery/orders"]').click();
  await p.locator("tbody tr").first().click();
  await click("Move to Packed");
  await p.getByRole("dialog").waitFor({ state: "hidden" });
  assert.equal(db.snapshot().grocery.version, 7);
  await click("Sales & growth");
  await p.locator(".plot").waitFor();
  await click("Top products");
  await p.getByLabel("Rank products").selectOption("Trending");
  assert.equal(await p.locator("tbody tr").count(), 25);
  await click("Vendor results");
  await p.getByText("Vendor scorecard").waitFor();
  await click("Stock & wastage");
  await click("Farm eggs");
  await fill("Batch reference", "DEMO");
  await fill("Low stock threshold", "4");
  await fill("Units", "5");
  await fill("Unit cost", "12");
  await p.locator("dialog .primary").click();
  await click("Record loss");
  await p.locator("dialog select").nth(0).selectOption("1");
  await p.locator("dialog select").nth(1).selectOption({ index: 1 });
  await p.locator("dialog select").nth(2).selectOption("Damage");
  await fill("Units", "2");
  await p.locator("dialog .primary").click();
  await p.locator("dialog").waitFor({ state: "hidden" });
  await p.getByText("Low stock", { exact: true }).first().waitFor();
  assert.equal(db.snapshot().grocery.losses[0].amount, 24);
  await click("Module leads");
  await p.locator("tbody tr").first().click();
  await fill("Operations lead", "Test Lead");
  await click("Save assignment");
  await p.getByText("Test Lead", { exact: true }).waitFor();
  await p.locator('nav a[href="#/grocery/applications"]').click();
  await p.getByText("Submissions from", { exact: false }).waitFor();
  await click("Subscriptions");
  await p.locator(".plans button").first().click();
  await fill("Price per 30 days", "149");
  await click("Save plan");
  await p.locator("dialog").waitFor({ state: "hidden" });
  await p.getByLabel("Subscription status").selectOption("Due soon");
  await p.getByText("2 days left", { exact: true }).first().click();
  await p.getByLabel("Next plan").selectOption("pos");
  await click("Renew for ₹149");
  await p.locator("dialog").waitFor({ state: "hidden" });
  assert.equal(db.snapshot().grocery.terms.at(-1).fee, 149);
  await p.goto("http://127.0.0.1:3140/partner/index.html");
  await p
    .locator("flt-semantics-placeholder")
    .waitFor({ state: "attached", timeout: 12000 });
  console.log("browser checks passed");
} finally {
  await browser.close();
}
