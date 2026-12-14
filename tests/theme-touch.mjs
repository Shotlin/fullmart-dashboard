import { demoLogin } from "../lib/demo-login.mjs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 375, height: 820 },
  });
  p.setDefaultTimeout(10000);
  await p.request.post("http://127.0.0.1:3140/api/session", {
    data: demoLogin,
  });
  await p.goto("http://127.0.0.1:3140/#/all/theme");
  const handles = p.locator(".grip");
  await handles.first().waitFor();
  await handles.nth(2).scrollIntoViewIfNeeded();
  const cdp = await p.context().newCDPSession(p);
  const a = await handles.nth(2).boundingBox(),
    b = await handles.first().boundingBox();
  const touch = (type, y) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: y ? [{ x: a.x + 15, y: y + 15 }] : [],
    });
  await touch("touchStart", a.y);
  for (let i = 1; i <= 8; i++)
    await touch("touchMove", a.y + ((b.y - a.y) * i) / 8);
  await touch("touchEnd");
  await p.waitForTimeout(300);
  assert.equal(await p.locator(".editBlock").first().innerText(), "Featured");
  await p.getByText("Preview app", { exact: true }).tap();
  await p.locator(".phoneStage").scrollIntoViewIfNeeded();
  await p.frameLocator("iframe[title]").locator("flutter-view").waitFor();
  await p.waitForTimeout(2000);
  await p.screenshot({ path: "/tmp/fmart-touch.png" });
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    true,
  );
  await p.getByText("Back to editor").tap();
  assert.equal(await p.locator(".editBlock").first().innerText(), "Featured");
  console.log("Touch drag, preview and editor state passed");
} finally {
  await browser.close();
}
