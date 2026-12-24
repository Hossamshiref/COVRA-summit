import sharp from "sharp";
import { randomUUID } from "crypto";
export async function adminImage(image: File) {
  if (image.size > 4000000) return null;
  try {
    const img = sharp(Buffer.from(await image.arrayBuffer()), {
      limitInputPixels: 24000000,
    });
    if (!["jpeg", "png", "webp"].includes((await img.metadata()).format || ""))
      return null;
    return {
      fileName: randomUUID() + ".webp",
      buffer: await img
        .rotate()
        .resize({
          width: 1440,
          height: 1440,
          fit: "inside",
          withoutEnlargement: true,
        })
        .webp({ quality: 88 })
        .toBuffer(),
    };
  } catch {
    return null;
  }
}
