import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { demoLogin } from "../lib/demo-login.mjs";
const browser = await chromium.launch({ channel: "chrome" });
const base = process.env.LOGIN_BASE || "http://127.0.0.1:3140";
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 920 },
  });
  const p = await context.newPage();
  p.setDefaultTimeout(10000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const button = (name) => p.getByRole("button", { name, exact: true });
  await p.goto(base + "/#/all/theme");
  await button("Demo login").waitFor();
  await p.screenshot({ path: "/tmp/fmart-login.png" });
  assert.equal((await context.request.get(base + "/api")).status(), 401);
  assert.equal(
    (await context.request.post(base + "/api", { data: {} })).status(),
    401,
  );
  assert.equal(
    (await context.request.post(base + "/api/chat", { data: {} })).status(),
    401,
  );
  assert.equal(
    (
      await context.request.get(base + "/api/documents", {
        headers: { "x-fullmart-review": "1" },
      })
    ).status(),
    401,
  );
  await p.getByLabel("Email ID").fill("wrong@example.test");
  await p.getByLabel("Password", { exact: true }).fill("incorrect");
  await button("Sign in").click();
  await p.getByRole("alert").waitFor();
  await button("Demo login").click();
  assert.equal(await p.getByLabel("Email ID").inputValue(), demoLogin.email);
  assert.equal(
    await p.getByLabel("Password", { exact: true }).inputValue(),
    demoLogin.password,
  );
  await p.locator(".blockOrder").waitFor();
  assert.equal(await p.getByText("Local demo").count(), 0);
  const cookie = (await context.cookies()).find((c) => c.name === "fm_admin");
  assert.ok(cookie?.httpOnly);
  await p.reload();
  await p.locator(".blockOrder").waitFor();
  const other = await context.newPage();
  await other.goto(base);
  await other.locator(".card").first().waitFor();
  await button("Log out").click();
  await button("Demo login").waitFor();
  await other.getByText("Demo login", { exact: true }).waitFor();
  await other.close();
  assert.equal((await context.request.get(base + "/api")).status(), 401);
  assert.equal(
    (
      await context.request.get(base + "/api", {
        headers: { cookie: "fm_admin=" + cookie.value },
      })
    ).status(),
    401,
  );
  await p.reload();
  await button("Demo login").waitFor();
  for (const width of [320, 375, 768]) {
    await p.setViewportSize({ width, height: 820 });
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    if (width === 375)
      await p.screenshot({ path: "/tmp/fmart-login-mobile.png" });
  }
  await p.setViewportSize({ width: 375, height: 820 });
  await p.getByLabel("Email ID").fill(demoLogin.email);
  await p.getByLabel("Password", { exact: true }).fill(demoLogin.password);
  await button("Sign in").click();
  await p.locator(".card").first().waitFor();
  await p.getByLabel("Account menu").click();
  await p.locator(".userMenu button").click();
  await button("Demo login").waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Login, guarded routes, reload, logout, revocation, mobile, tab sync passed",
  );
} finally {
  await browser.close();
}
