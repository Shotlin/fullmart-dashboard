import { demoLogin } from "../lib/demo-login.mjs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const p = await browser.newPage();
p.setDefaultTimeout(8000);
const issues = [];
p.on("pageerror", (e) => issues.push(e.message));
p.on("console", (m) => {
  if (m.type() === "error") console.log([p.url(), m.text().slice(-220)]);
});
try {
  await p.request.post("http://127.0.0.1:3140/api/session", {
    data: demoLogin,
  });
  await p.goto("http://127.0.0.1:3140/");
  await p.locator(".card").first().waitFor();
  async function visit(page, w, shot) {
    await p.setViewportSize({ width: w, height: 925 });
    await p.evaluate((route) => (location.hash = "/" + route), page);
    await p.waitForTimeout(170);
    const bad = await p.evaluate(() =>
      [
        ...document.querySelectorAll(
          "html,body,main,.scroll,td,button,.metrics>div,.stats,section,form,.line,.mix,.legend,.plans,.identity,.charts",
        ),
      ]
        .filter((x) => x.clientWidth && x.scrollWidth > x.clientWidth + 2)
        .slice(0, 4)
        .map((x) => [
          x.tagName,
          x.className,
          x.clientWidth,
          x.scrollWidth,
          x.innerText.slice(0, 28),
        ]),
    );
    if (bad.length) issues.push([w, page, bad]);
    if (shot) await p.screenshot({ path: "/tmp/" + shot + ".png" });
  }
  await visit("all/growth", 1440, "fm-growth");
  await visit("grocery/billing", 1440, "fm-plans");
  for (const w of [320, 360, 390, 768]) {
    for (const k of [
      "ads",
      "theme",
      "delivery",
      "home",
      "orders",
      "items",
      "customers",
      "support",
      "returns",
      "riders",
      "products",
      "performance",
      "operations",
      "growth",
      "billing",
      "channels",
      "applications",
      "activity",
      "coupons",
      "zones",
      "partners",
      "leads",
      "rate",
    ])
      await visit(
        "all/" + k,
        w,
        w === 360 && ["growth", "billing", "customers"].includes(k)
          ? "phone-" + k
          : null,
      );
    for (const k of [
      "grocery",
      "ecommerce",
      "pharmacy",
      "restaurant",
      "services",
      "rides",
    ])
      await visit(k + "/home", w);
  }
  for (const key of [
    "customers",
    "support",
    "returns",
    "riders",
    "billing",
    "items",
    "orders",
    "applications",
    "partners",
    "channels",
  ]) {
    await visit("grocery/" + key, 320);
    await p.locator("tbody tr").first().click();
    await p.locator("dialog[open]").waitFor();
    const broken = await p.evaluate(() =>
      [
        ...document.querySelectorAll(
          "dialog,dialog form,dialog .line,dialog button,dialog .proof,dialog dd",
        ),
      ]
        .filter((x) => x.clientWidth && x.scrollWidth > x.clientWidth + 2)
        .map((x) => [x.tagName, x.innerText.slice(0, 28)]),
    );
    if (broken.length) issues.push(["modal", key, broken]);
    await p.keyboard.press("Escape");
  }
  console.log(JSON.stringify(issues.slice(0, 12)));
  assert.equal(issues.length, 0);
} finally {
  await browser.close();
}
