import { authenticated } from "../../../lib/auth.mjs";
import { database, local } from "../../../lib/local.mjs";
export function GET(req) {
  if (!local(req) || req.headers.get("x-fullmart-review") !== "1")
    return new Response(null, { status: 403 });
  if (!authenticated(req)) return new Response(null, { status: 401 });
  const q = new URL(req.url).searchParams;
  const bytes = database().document(
    q.get("module"),
    Number(q.get("id")),
    Number(q.get("slot")),
  );
  if (!bytes) return new Response(null, { status: 404 });
  return new Response(bytes, {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
