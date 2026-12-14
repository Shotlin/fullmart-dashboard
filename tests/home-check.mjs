import { demoLogin } from "../lib/demo-login.mjs";
import { chromium } from "playwright-core";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 990 } });
  p.on("pageerror", (e) => console.log("error", e.message.slice(0, 150)));
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 120));
  });
  await p.request.post("http://127.0.0.1:3140/api/session", {
    data: demoLogin,
  });
  for (const module of [
    "grocery",
    "restaurant",
    "pharmacy",
    "ecommerce",
    "services",
    "rides",
  ]) {
    await p.goto("http://127.0.0.1:3140/#/" + module + "/theme");
    await p
      .frameLocator("iframe[title]")
      .locator("flutter-view")
      .waitFor({ timeout: 12000 });
    await p.waitForTimeout(1700);
    await p.screenshot({ path: "/tmp/fmart-" + module + ".png" });
    console.log(module);
  }
} finally {
  await browser.close();
}
