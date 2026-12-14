import { database, local } from "../../../lib/local.mjs";
import { modules } from "../../../lib/modules.mjs";
import { shop } from "../../../lib/commerce.mjs";
export function GET(req) {
  if (!local(req)) return new Response(null, { status: 403 });
  const m = modules.find(
    (m) => m.id === new URL(req.url).searchParams.get("module"),
  );
  if (!m) return new Response(null, { status: 404 });
  const km = Number(new URL(req.url).searchParams.get("km") ?? 3);
  if (!Number.isFinite(km) || km < 0 || km > 1000)
    return new Response(null, { status: 400 });
  return Response.json(shop(m, database().moduleState(m.id), undefined, km), {
    headers: { "Cache-Control": "no-store" },
  });
}
