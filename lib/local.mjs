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
  const preview =
    process.env.VERCEL_ENV === "preview" &&
    process.env.FULLMART_PREVIEW_SECRET?.length >= 32;
  return (
    (hosted
      ? preview &&
        [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL]
          .filter(Boolean)
          .includes(host)
      : /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) &&
    (!req.headers.get("origin") ||
      req.headers.get("origin") === (hosted ? "https://" : "http://") + host) &&
    ["same-origin", "none", null].includes(req.headers.get("sec-fetch-site"))
  );
}
