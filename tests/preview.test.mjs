import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { local } from "../lib/local.mjs";
import { authenticated, issue } from "../lib/auth.mjs";
test("Hosted demo requires an allowed preview origin and signed, unexpired session", () => {
  const host = "fullmart-preview.example.test";
  Object.assign(process.env, {
    VERCEL: "1",
    VERCEL_ENV: "preview",
    VERCEL_URL: host,
  });
  delete process.env.FULLMART_PREVIEW_SECRET;
  const req = {
    headers: new Headers({ host, origin: "https://" + host }),
    cookies: new Map(),
  };
  assert.equal(local(req), false);
  process.env.FULLMART_PREVIEW_SECRET = randomBytes(32).toString("hex");
  assert.equal(local(req), true);
  const value = issue(req);
  req.cookies.set("fm_admin", { value });
  assert.ok(authenticated(req));
  req.cookies.set("fm_admin", { value: value.replace(/\.\d+\./, ".1.") });
  assert.equal(authenticated(req), false);
  req.headers.set("origin", "https://elsewhere.test");
  assert.equal(local(req), false);
  req.headers.set("origin", "https://" + host);
  process.env.VERCEL_ENV = "production";
  assert.equal(local(req), false);

  const customHost = "fullmartdashboard.agnixstudio.com";
  process.env.VERCEL_PROJECT_PRODUCTION_URL = customHost;
  req.headers.set("host", customHost);
  req.headers.set("origin", "https://" + customHost);
  assert.equal(local(req), true);
  req.cookies.set("fm_admin", { value: issue(req) });
  assert.equal(authenticated(req), true);
  req.headers.set("sec-fetch-site", "cross-site");
  assert.equal(local(req), false);
  req.headers.delete("sec-fetch-site");

  // Explicitly support a secondary domain when Vercel reports another alias.
  process.env.VERCEL_PROJECT_PRODUCTION_URL = "other-fullmart.example.test";
  assert.equal(local(req), false);
  process.env.FULLMART_DEMO_HOST = customHost;
  assert.equal(local(req), true);
  delete process.env.FULLMART_PREVIEW_SECRET;
  assert.equal(local(req), false);
});
