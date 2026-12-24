import sharp from "sharp";
import { randomUUID, createHash } from "crypto";
import { supabaseAdmin } from "./supabase";
export async function uploadReceipt(file: FormDataEntryValue | null) {
  if (!(file instanceof File) || !file.size || file.size > 4 * 1024 * 1024)
    throw new Error("image");
  let buffer: Buffer;
  try {
    const image = sharp(Buffer.from(await file.arrayBuffer()), {
      limitInputPixels: 24000000,
      failOn: "error",
    });
    const meta = await image.metadata();
    if (
      !["jpeg", "png", "webp"].includes(meta.format || "") ||
      (meta.pages || 1) > 1
    )
      throw new Error();
    buffer = await image
      .rotate()
      .resize({
        width: 2200,
        height: 2600,
        fit: "inside",
        withoutEnlargement: true,
      })
      .jpeg({ quality: 90 })
      .toBuffer();
  } catch {
    throw new Error("image");
  }
  const hash = createHash("sha256").update(buffer).digest("hex");
  const path = randomUUID() + ".jpg";
  const { error } = await supabaseAdmin!.storage
    .from("receipts")
    .upload(path, buffer, { contentType: "image/jpeg", upsert: false });
  if (error) throw new Error("storage");
  return { path, hash };
}
export async function discardReceipt(path?: string) {
  if (path) await supabaseAdmin!.storage.from("receipts").remove([path]);
}
