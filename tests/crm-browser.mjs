import { demoLogin } from "../lib/demo-login.mjs";
import { day } from "../lib/modules.mjs";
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
  const dialog = p.locator("dialog");
  const click = (name) =>
    dialog.getByRole("button", { name, exact: true }).click();
  const shot = async (name) => {
    await p.waitForTimeout(200);
    await p.screenshot({ path: "/tmp/crm-" + name + ".png" });
  };
  await go("all/customers");
  await p.locator("tbody tr").first().click();
  await shot("customer");
  await click("Activity");
  await click("Account");
  await dialog.getByText("Account registered").waitFor();
  await click("Close");
  await go("services/orders/record/800401");
  await dialog.getByText("Professional ID").waitFor();
  await shot("visit");
  await click("Close");
  await go("all/returns");
  await p.getByText("New return", { exact: true }).click();
  await p.getByLabel("Find order").fill("800301");
  await p.locator(".record").first().click();
  await dialog.locator("select").first().selectOption({ index: 1 });
  await dialog.getByLabel("Return reason").fill("Damaged during delivery");
  await dialog
    .locator("textarea")
    .fill("Box arrived with a crushed corner. Please review.");
  await dialog.locator("input[type=file]").setInputFiles("public/t_shop.png");
  await click("Submit return");
  await dialog.locator('img[alt="Case attachment"]').waitFor();
  assert(
    await dialog
      .locator('img[alt="Case attachment"]')
      .evaluate((img) => img.complete && img.naturalWidth > 0),
  );
  await shot("return");
  await click("Evidence");
  await dialog.getByLabel("Review findings").fill("Demo image reviewed");
  await click("Save review");
  await dialog
    .locator("strong")
    .filter({ hasText: "Supports request" })
    .waitFor();
  await click("Conversation");
  await click("Internal");
  await dialog.locator("textarea").fill("Staff only");
  await click("Save internal note");
  await dialog.getByText("Staff only", { exact: true }).waitFor();
  await click("Vendor");
  await dialog.locator("textarea").fill("Can you arrange pickup?");
  await click("Send in demo");
  await dialog.getByText("Can you arrange pickup?", { exact: true }).waitFor();
  const popup = context.waitForEvent("page");
  await click("Open vendor demo chat");
  const vendor = await popup;
  vendor.setDefaultTimeout(7000);
  await vendor.getByText("Can you arrange pickup?").waitFor();
  assert.equal(await vendor.getByText("Staff only").count(), 0);
  await vendor.locator("textarea").fill("We can pick it up tomorrow.");
  await vendor.getByText("Send reply").click();
  await vendor.getByText("We can pick it up tomorrow.").waitFor();
  await vendor.close();
  await p.bringToFront();
  await dialog.getByText("We can pick it up tomorrow.").waitFor();
  await shot("chat");
  for (const stage of [
    "Investigating",
    "Approved",
    "Pickup scheduled",
    "Collected",
    "Inspected",
    "Refund recorded",
  ]) {
    await click("Decision");
    if (stage === "Pickup scheduled") {
      await dialog
        .getByLabel("Courier and pickup reference")
        .fill("Example pickup");
      await dialog.getByLabel("Pickup date").fill(day());
    }
    if (stage === "Refund recorded")
      await dialog.getByLabel("Refund reference").fill("DEMO-123");
    await dialog
      .getByLabel("Reason or findings")
      .fill("Verified in local test");
    await click("Confirm " + stage);
    await dialog.locator(".events").waitFor();
  }
  await click("Decision");
  await dialog.getByText("Refund recorded · DEMO-123").waitFor();
  assert.deepEqual(errors, []);
  console.log("CRM and two-way return workflow passed");
} finally {
  server.kill();
  await browser?.close();
}
