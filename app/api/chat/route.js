import { authenticated } from "../../../lib/auth.mjs";
import { database, local } from "../../../lib/local.mjs";
import { InputError } from "../../../lib/store.mjs";
import { decodePhoto } from "../../../lib/photo.mjs";
export async function POST(req) {
  if (!local(req) || req.headers.get("content-type") !== "application/json")
    return new Response(null, { status: 403 });
  try {
    if (+req.headers.get("content-length") > 3200000)
      throw new InputError("Choose a photo up to 2 MB.");
    const { token, module, caseId, channel, reply } = await req.json();
    if (!token && !authenticated(req))
      return new Response(null, { status: 401 });
    if (reply) await decodePhoto({ action: "cases", values: reply });
    const db = database();
    return Response.json(
      token
        ? db.thread(token, reply)
        : { token: db.preview(module, caseId, channel) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return Response.json(
      {
        error:
          e instanceof InputError
            ? e.message
            : "Unable to load the conversation.",
      },
      { status: 400 },
    );
  }
}
