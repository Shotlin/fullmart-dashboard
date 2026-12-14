import { demoLogin } from "../lib/demo-login.mjs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3145"],
  {
    env: { ...process.env, FULLMART_DB: ":memory:" },
    stdio: ["ignore", "pipe", "inherit"],
  },
);
let browser;
try {
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("Dashboard not ready")), 10000);
    server.once("exit", () => {
      clearTimeout(timer);
      reject(Error("Test server stopped"));
    });
    server.stdout.on("data", (s) => {
      if (s.toString().includes("Ready")) {
        clearTimeout(timer);
        resolve();
      }
    });
  });
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const context = await browser.newContext({
    viewport: { width: 1420, height: 960 },
  });
  const p = await context.newPage();
  p.setDefaultTimeout(7500);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 180));
  });
  await p.request.post("http://127.0.0.1:3145/api/session", {
    data: demoLogin,
  });
  const go = async (path) => {
    await p.goto("http://127.0.0.1:3145/#/" + path);
    await p.waitForTimeout(350);
  };
  await go("all/ads");
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  const field = (name) => p.getByLabel(name).first();
  await field("Campaign name").fill("Milk specials");
  await field("Find product").fill("Amul Gold");
  await p.waitForTimeout(2400);
  await p.screenshot({ path: "/tmp/fmart-ads.png" });
  await click("Launch campaign");
  await p.getByText("Milk specials · Live").waitFor();
  const app = await context.newPage();
  app.setDefaultTimeout(12000);
  await app.setViewportSize({ width: 390, height: 850 });
  app.on("response", (r) => {
    if (r.status() >= 400) console.log(r.status(), r.url().split("?")[0]);
  });
  await app.goto("http://127.0.0.1:3145/customer/index.html?module=grocery");
  await app.locator("flt-semantics-placeholder").evaluate((el) => el.click());
  await app
    .getByRole("group", { name: /Fullmart Grocery/ })
    .first()
    .waitFor({ state: "attached" });
  await go("grocery/theme");
  await p.locator(".grip").nth(2).dragTo(p.locator(".grip").first());
  assert.equal(await p.locator(".editBlock").first().innerText(), "Featured");
  await p.getByText("Section design", { exact: true }).first().click();
  await p.getByLabel("Compact cards").first().check();
  await field("Store name").fill("Market Square");
  await field("Heading 1").fill("Weekly deals");
  await p.getByText(/Categories below search/).click();
  await click("Move Fresh up");
  await p.locator("#design-categories summary").click();
  await click("Move oil up");
  await p
    .getByText(/Products & advertisement/)
    .nth(1)
    .click();
  await p.getByLabel("Sponsored first position").nth(1).selectOption("6");
  await p.getByLabel("Add product", { exact: true }).nth(1).selectOption("4");
  await p.locator("input[type=file]").setInputFiles("public/t_grocery.png");
  await p.getByText("Remove banner image").waitFor();
  await click("Save draft");
  await p.waitForTimeout(600);
  const before = await (
    await p.request.get("http://127.0.0.1:3145/api/storefront?module=grocery")
  ).json();
  assert.equal(before.title, "Fullmart Grocery");
  await click("Publish theme");
  await app
    .getByRole("group", { name: /Market Square/ })
    .first()
    .waitFor({ state: "attached" });
  await app.screenshot({ path: "/tmp/fmart-direct.png" });
  await app.close();
  await p.waitForTimeout(600);
  await go("grocery/delivery");
  assert.match(await p.locator(".stDonut").innerText(), /₹40/);
  await field("Pricing model").selectOption("distance");
  await field("Split method").selectOption("percent");
  await field("Rider share").fill("75");
  await click("Save delivery rule");
  await p.getByText("3 km · ₹48 total · Rider ₹36 · Platform ₹12").waitFor();
  await p.screenshot({ path: "/tmp/fmart-pay.png" });
  await p.goto("http://127.0.0.1:3145/storefront?module=grocery");
  await p.waitForFunction(() => window.shopJSON);
  const store = await p.evaluate(() => JSON.parse(window.shopJSON));
  assert.equal(store.title, "Market Square");
  assert.equal(store.fee, 48);
  assert.equal(store.order[0], "row0");
  assert.equal(store.rows[0].compact, true);
  assert.equal(store.rows[0].products[0].ad, 1);
  assert.equal(store.groups[0].title, "oil");
  assert.equal(store.navigation[0], "Fresh");
  assert.ok(store.image);
  assert.equal(store.rows[1].products[0].ad, -2);
  assert.equal(store.rows[1].products.length, 2);
  await p.waitForTimeout(2000);
  await p.screenshot({ path: "/tmp/fmart-shop.png" });
  const frame = p.frameLocator("iframe");
  await frame.locator("flutter-view").waitFor();
  await frame.locator("flt-semantics-placeholder").evaluate((el) => el.click());
  await frame
    .getByRole("button", { name: /Sponsored.*Amul Gold/ })
    .first()
    .click();
  await p.waitForFunction(() => localStorage.getItem("ad:grocery:1") === "1");
  await p.getByRole("button", { name: /Reset app view/ }).click();
  await p.locator("input[type=range]").focus();
  await p.keyboard.press("ArrowRight");
  await p.waitForFunction(() => JSON.parse(window.shopJSON).fee === 52);
  await p.waitForTimeout(1800);

  await p.waitForTimeout(1100);
  await p.screenshot({ path: "/tmp/fmart-module.png" });
  assert.deepEqual(errors, []);
  console.log("Storefront, sponsored listing and rider pricing passed");
} finally {
  server.kill();
  await browser?.close();
}
