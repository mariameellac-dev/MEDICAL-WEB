import "server-only";
import { randomBytes } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import sharp from "sharp";

export const uploadDir = () => path.resolve(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR || "./uploads");

/** Convertit l'image envoyée en WebP compressé (CDC §5 Performance) et renvoie son URL publique. */
export async function saveImage(file: File | null, maxWidth = 1200): Promise<string | null> {
  if (!file || typeof file === "string" || file.size === 0) return null;
  if (file.size > 6 * 1024 * 1024) throw new Error("Image trop lourde (6 Mo maximum).");
  if (!/^image\/(jpeg|png|webp|gif|avif)$/.test(file.type)) throw new Error("Format d'image non pris en charge.");
  const buf = Buffer.from(await file.arrayBuffer());
  const out = await sharp(buf).rotate().resize({ width: maxWidth, withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
  const name = `${Date.now().toString(36)}-${randomBytes(6).toString("hex")}.webp`;
  await mkdir(uploadDir(), { recursive: true });
  await writeFile(path.join(uploadDir(), name), out);
  return `/media/${name}`;
}
