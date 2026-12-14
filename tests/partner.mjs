import { demoLogin } from "../lib/demo-login.mjs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3142"],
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
  const p = await browser.newPage({ viewport: { width: 420, height: 900 } });
  p.setDefaultTimeout(5000);
  p.on("pageerror", (e) => console.log(e.message.slice(0, 180)));
  p.on("response", (r) => {
    if (r.status() >= 400) console.log(r.status(), r.url().split("?")[0]);
  });
  await p.goto("http://127.0.0.1:3142/partner/index.html");
  await p.waitForTimeout(2000);
  await p.locator("flt-semantics-placeholder").evaluate((el) => el.click());
  await p.waitForTimeout(500);
  await p.getByText("Register my business").first().click();
  await p.waitForTimeout(450);
  await p
    .getByText(/Next: Grocery/)
    .first()
    .click();
  await p.waitForTimeout(500);
  const phone = "9" + String(Date.now()).slice(-9);
  const name = "Demo Market " + phone.slice(-4);
  for (const [i, value] of [
    name,
    "Example Owner",
    phone,
    "Test Area",
  ].entries()) {
    const field = p.getByRole("textbox").nth(i);
    await field.click();
    await p.waitForTimeout(250);
    await p.keyboard.insertText(value);
    await p.waitForTimeout(120);
  }
  for (const label of ["Business photo", "Food licence"]) {
    const event = p.waitForEvent("filechooser");
    await p.getByRole("button", { name: new RegExp(label) }).click();
    await (await event).setFiles("public/t_grocery.png");
    await p.waitForTimeout(400);
  }
  const post = p.waitForResponse((r) => r.url().endsWith("/api/partner"));
  await p.getByText("Submit application").click();
  await p.waitForTimeout(500);
  console.log((await p.locator("body").ariaSnapshot()).slice(-800));
  const reply = await post;
  assert.equal(reply.status(), 200);
  await p.getByText(/Waiting for admin review/).waitFor();
  const admin = await browser.newPage();
  await admin.request.post("http://127.0.0.1:3142/api/session", {
    data: demoLogin,
  });
  await admin.goto("http://127.0.0.1:3142/#/grocery/applications");
  await admin.getByText(name, { exact: true }).click({ timeout: 4000 });
  await admin.getByRole("checkbox").first().waitFor({ timeout: 3000 });
  await admin.getByRole("checkbox").nth(1).waitFor();
  for (const box of await admin.getByRole("checkbox").all()) await box.check();
  await admin.getByLabel("Commission (%)").fill("11.5");
  await admin.getByText("Approve at 11.5%").click({ timeout: 3000 });
  await admin.getByRole("dialog").waitFor({ state: "hidden", timeout: 3500 });
  await p.getByText("Refresh status").click();
  await p.getByText(/Approved · Commission 11.5%/).waitFor();
  await admin.locator('nav a[href="#/grocery/billing"]').click();
  await admin.getByText(name, { exact: true }).click();
  await admin.getByRole("button", { name: "Assign for ₹99" }).click();
  await admin.getByRole("dialog").waitFor({ state: "hidden", timeout: 4500 });
  await p.getByText("Refresh status").click();
  await p.getByText(/POS · ₹99 for 30 days/).waitFor();
  console.log("Partner registration, approval and POS plan passed");
} finally {
  server.kill();
  await browser?.close();
}
