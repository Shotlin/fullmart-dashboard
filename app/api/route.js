import { authenticated } from "../../lib/auth.mjs";
import { decodePhoto } from "../../lib/photo.mjs";
import { database, local } from "../../lib/local.mjs";
import { InputError } from "../../lib/store.mjs";
export const dynamic = "force-dynamic";
export function GET(req) {
  if (!local(req)) return new Response(null, { status: 403 });
  if (!authenticated(req))
    return Response.json({ error: "Sign in to continue." }, { status: 401 });
  const store = database();
  if (req.headers.get("x-workspace-versions") === store.versions())
    return new Response(null, { status: 204 });
  return Response.json(store.snapshot(), {
    headers: { "Cache-Control": "no-store" },
  });
}
export async function POST(req) {
  if (!local(req) || req.headers.get("content-type") !== "application/json")
    return new Response(null, { status: 403 });
  try {
    if (!authenticated(req))
      return Response.json({ error: "Sign in to continue." }, { status: 401 });
    const store = database();
    if (+req.headers.get("content-length") > 3400000)
      throw new InputError("Use a photo under 2 MB.");
    const body = await req.json();
    await decodePhoto(body);
    return Response.json(store.save(body));
  } catch (e) {
    return Response.json(
      {
        error: e instanceof InputError ? e.message : "Unable to save changes.",
      },
      { status: 400 },
    );
  }
}
