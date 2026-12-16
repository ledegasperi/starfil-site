/**
 * Onde ficam as variantes WebP: na pasta IMAGES_OUTPUT_DIR quando ela está
 * configurada (VPS), senão no banco (homologação na Vercel, sem disco fixo).
 */
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { imageFiles } from "@/db/schema";

function dir() {
  return process.env.IMAGES_OUTPUT_DIR ? path.resolve(process.env.IMAGES_OUTPUT_DIR) : null;
}

export async function variantExists(name: string): Promise<boolean> {
  const d = dir();
  if (d) {
    try {
      await stat(path.join(d, name));
      return true;
    } catch {
      return false;
    }
  }
  const [row] = await db.select({ name: imageFiles.name }).from(imageFiles).where(eq(imageFiles.name, name)).limit(1);
  return Boolean(row);
}

export async function saveVariant(name: string, data: Buffer) {
  const d = dir();
  if (d) {
    await mkdir(d, { recursive: true });
    await writeFile(path.join(d, name), data);
    return;
  }
  await db.insert(imageFiles).values({ name, data }).onConflictDoNothing();
}

export async function readVariant(name: string): Promise<Buffer | null> {
  const d = dir();
  if (d) {
    try {
      return await readFile(path.join(d, name));
    } catch {
      // cai para o banco: fotos enviadas antes de a pasta existir
    }
  }
  const [row] = await db.select({ data: imageFiles.data }).from(imageFiles).where(eq(imageFiles.name, name)).limit(1);
  return row?.data ?? null;
}
