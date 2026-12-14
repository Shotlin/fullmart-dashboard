import { authenticated } from "../../../lib/auth.mjs";
import { database, local } from "../../../lib/local.mjs";
export function GET(req) {
  if (!local(req) || req.headers.get("sec-fetch-site") !== "same-origin")
    return new Response(null, { status: 403 });
  if (!authenticated(req)) return new Response(null, { status: 401 });
  const params = new URL(req.url).searchParams;
  const blob = database().proof(params.get("module"), params.get("id"));
  return blob
    ? new Response(blob, {
        headers: {
          "Content-Type": "image/jpeg",
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
      })
    : new Response(null, { status: 404 });
}
