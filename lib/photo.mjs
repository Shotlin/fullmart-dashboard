import sharp from "sharp";
import { InputError } from "./store.mjs";
export async function decodePhoto(body) {
  if (body.action === "theme" && body.values?.image) {
    try {
      const photo = sharp(Buffer.from(body.values.image, "base64"), {
        limitInputPixels: 20000000,
      });
      if (!["jpeg", "png", "webp"].includes((await photo.metadata()).format))
        throw Error();
      body.values.image = (
        await photo
          .rotate()
          .resize({
            width: 1200,
            height: 640,
            fit: "inside",
            withoutEnlargement: true,
          })
          .jpeg({ quality: 86 })
          .toBuffer()
      ).toString("base64");
    } catch {
      throw new InputError("Select a valid JPG, PNG or WebP banner.");
    }
  }
  if (body.action === "cases" && body.values?.photo) {
    const encoded = body.values.photo;
    if (typeof encoded !== "string" || encoded.length > 2800000)
      throw new InputError("Use a photo under 2 MB.");
    try {
      const image = sharp(Buffer.from(encoded, "base64"), {
        limitInputPixels: 20000000,
      });
      if (!["jpeg", "png", "webp"].includes((await image.metadata()).format))
        throw Error();
      body.values.photo = await image
        .rotate()
        .resize({
          width: 1800,
          height: 1800,
          fit: "inside",
          withoutEnlargement: true,
        })
        .jpeg({ quality: 88 })
        .toBuffer();
    } catch {
      throw new InputError("Choose a valid JPG, PNG or WebP photo.");
    }
  }
}
