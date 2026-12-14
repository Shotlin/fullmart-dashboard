import { database, local } from "../../../lib/local.mjs";
import { InputError } from "../../../lib/store.mjs";
import sharp from "sharp";
export async function POST(req) {
  if (
    !local(req) ||
    req.headers.get("content-type")?.split(";")[0] !== "application/json"
  )
    return new Response(null, { status: 403 });
  const json = (body, status = 200) =>
    Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
  try {
    if (+req.headers.get("content-length") > 6500000)
      return json({ error: "Choose smaller images." }, 413);
    const v = await req.json();
    if (v.lookup) return json(database().lookup(v.lookup));
    if (!Array.isArray(v.images) || v.images.length !== 2)
      return json({ error: "Attach both sample images." }, 400);
    const files = [];
    for (const img of v.images) {
      if (typeof img !== "string" || img.length > 2900000)
        throw new InputError("Choose images under 2 MB each.");
      const input = Buffer.from(img, "base64");
      const image = sharp(input, { limitInputPixels: 20000000 });
      if (!["jpeg", "png"].includes((await image.metadata()).format))
        throw new InputError("Use JPG or PNG files.");
      files.push(
        await image
          .rotate()
          .resize({
            width: 1800,
            height: 1800,
            fit: "inside",
            withoutEnlargement: true,
          })
          .jpeg({ quality: 88 })
          .toBuffer(),
      );
    }
    return json(database().apply(v, files));
  } catch (e) {
    return json(
      {
        error:
          e instanceof InputError
            ? e.message
            : "Check both images and your details, then try again.",
      },
      400,
    );
  }
}
