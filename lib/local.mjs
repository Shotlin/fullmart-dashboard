import { openStore } from "./store.mjs";
let store;
export function database() {
  return (store ??= openStore(
    process.env.VERCEL
      ? "/tmp/fullmart-preview.sqlite"
      : process.env.FULLMART_DB,
  ));
}
export function local(req) {
  const host = req.headers.get("host");
  const hosted = !!process.env.VERCEL;
  const environment = process.env.VERCEL_ENV;
  const demoConfigured = process.env.FULLMART_PREVIEW_SECRET?.length >= 32;
  const hostedDomains =
    environment === "production"
      ? [
          process.env.FULLMART_DEMO_HOST,
          process.env.VERCEL_PROJECT_PRODUCTION_URL,
        ]
      : environment === "preview"
        ? [
            process.env.FULLMART_DEMO_HOST,
            process.env.VERCEL_URL,
            process.env.VERCEL_BRANCH_URL,
          ]
        : [];
  return (
    (hosted
      ? demoConfigured && hostedDomains.filter(Boolean).includes(host)
      : /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) &&
    (!req.headers.get("origin") ||
      req.headers.get("origin") === (hosted ? "https://" : "http://") + host) &&
    ["same-origin", "none", null].includes(req.headers.get("sec-fetch-site"))
  );
}
