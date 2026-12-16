/**
 * Sincroniza a pasta de imagens do FTP com o catálogo.
 *
 * O nome do arquivo é o código do produto, normalizado como os códigos:
 *   FO007S.jpg         foto principal
 *   FO007S_2.jpg       fotos adicionais, na ordem do número
 *   FO007S_desenho.jpg desenho técnico
 *   fo-007s.JPG        também vale
 * Arquivo sem produto correspondente fica registrado como "foto sem produto".
 * Cada imagem nova ou alterada vira WebP em três tamanhos na pasta de saída.
 */
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { and, eq, inArray, not, notInArray, like } from "drizzle-orm";
import sharp from "sharp";
import { db } from "@/db";
import { productImages, products } from "@/db/schema";
import { EXT, parseImageName } from "./name";
import { saveVariant, variantExists } from "./store";

export const IMAGE_SIZES = { thumb: 320, card: 640, zoom: 1400 } as const;
export type ImageSize = keyof typeof IMAGE_SIZES;

async function walk(dir: string): Promise<string[]> {
  const out: string[] = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    if (e.name.startsWith(".")) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(full)));
    else if (EXT.test(e.name)) out.push(full);
  }
  return out;
}

export function outputFile(hash: string, size: ImageSize) {
  return `${hash}-${size}.webp`;
}

async function renderVariants(src: Buffer, hash: string) {
  const meta = await sharp(src).metadata();
  for (const [size, width] of Object.entries(IMAGE_SIZES) as [ImageSize, number][]) {
    const name = outputFile(hash, size);
    if (await variantExists(name)) continue; // já gerada (o nome leva o hash do conteúdo)
    const data = await sharp(src)
      .rotate()
      .resize({ width, height: Math.round(width * 0.75), fit: "contain", background: "#ffffff" })
      .flatten({ background: "#ffffff" })
      .webp({ quality: 82 })
      .toBuffer();
    await saveVariant(name, data);
  }
  return { width: meta.width ?? null, height: meta.height ?? null };
}

/** Prefixo das fotos enviadas pelo admin: a leitura da pasta do FTP não mexe nelas. */
export const UPLOAD_PREFIX = "envio/";

export async function syncImages(sourceDir: string) {
  const files = await walk(sourceDir);
  const parsed = files
    .map((f) => ({ file: f, rel: path.relative(sourceDir, f), info: parseImageName(path.basename(f)) }))
    .filter((x) => x.info);

  const codes = [...new Set(parsed.map((p) => p.info!.codeNorm))];
  const productRows = codes.length
    ? await db.select({ id: products.id, codeNorm: products.codeNorm }).from(products).where(inArray(products.codeNorm, codes))
    : [];
  const productByCode = new Map(productRows.map((p) => [p.codeNorm, p.id]));

  const fromFtp = not(like(productImages.sourcePath, `${UPLOAD_PREFIX}%`));
  const existing = new Map((await db.select().from(productImages).where(fromFtp)).map((r) => [r.sourcePath, r]));
  let created = 0;
  let updated = 0;
  let orphans = 0;
  const seen: string[] = [];

  for (const p of parsed) {
    seen.push(p.rel);
    const data = await readFile(p.file);
    const hash = createHash("sha1").update(data).digest("hex").slice(0, 20);
    const productId = productByCode.get(p.info!.codeNorm) ?? null;
    if (!productId) orphans++;
    const prev = existing.get(p.rel);
    if (prev && prev.hash === hash && prev.productId === productId) continue;
    const dims = await renderVariants(data, hash);
    const values = {
      productId,
      sourcePath: p.rel,
      kind: p.info!.kind,
      sort: p.info!.sort,
      hash,
      width: dims.width,
      height: dims.height,
      updatedAt: new Date(),
    };
    if (prev) {
      await db.update(productImages).set(values).where(eq(productImages.id, prev.id));
      updated++;
    } else {
      await db.insert(productImages).values(values);
      created++;
    }
  }

  // Arquivos apagados do FTP saem do catálogo (as fotos enviadas pelo admin ficam).
  const removed = seen.length
    ? await db.delete(productImages).where(and(fromFtp, notInArray(productImages.sourcePath, seen))).returning({ id: productImages.id })
    : await db.delete(productImages).where(fromFtp).returning({ id: productImages.id });

  return { files: parsed.length, created, updated, removed: removed.length, orphans };
}

export type UploadResult = { file: string; status: "ok" | "sem-produto" | "nome-invalido" | "erro"; code?: string; message?: string };

/**
 * Foto enviada pelo admin: mesmo padrão de nome do FTP. Reenviar a mesma
 * foto (mesmo código e sufixo) substitui a anterior.
 */
export async function uploadImage(fileName: string, data: Buffer): Promise<UploadResult> {
  const info = parseImageName(fileName);
  if (!info) return { file: fileName, status: "nome-invalido" };
  const [product] = await db
    .select({ id: products.id, code: products.code })
    .from(products)
    .where(eq(products.codeNorm, info.codeNorm))
    .limit(1);
  if (!product) return { file: fileName, status: "sem-produto" };
  const hash = createHash("sha1").update(data).digest("hex").slice(0, 20);
  let dims;
  try {
    dims = await renderVariants(data, hash);
  } catch {
    return { file: fileName, status: "erro", message: "Arquivo de imagem inválido" };
  }
  const sourcePath = `${UPLOAD_PREFIX}${info.codeNorm}_${info.kind === "desenho" ? "desenho" : info.sort}`;
  const values = {
    productId: product.id,
    sourcePath,
    kind: info.kind,
    sort: info.sort,
    hash,
    width: dims.width,
    height: dims.height,
    updatedAt: new Date(),
  };
  await db.insert(productImages).values(values).onConflictDoUpdate({ target: productImages.sourcePath, set: values });
  return { file: fileName, status: "ok", code: product.code };
}
