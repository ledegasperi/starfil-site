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
import { mkdir, readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { eq, inArray, notInArray } from "drizzle-orm";
import sharp from "sharp";
import { db } from "@/db";
import { productImages, products } from "@/db/schema";
import { EXT, parseImageName } from "./name";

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

async function renderVariants(src: Buffer, hash: string, outDir: string) {
  const meta = await sharp(src).metadata();
  for (const [size, width] of Object.entries(IMAGE_SIZES) as [ImageSize, number][]) {
    const target = path.join(outDir, outputFile(hash, size));
    try {
      await stat(target);
      continue; // já gerada (o nome leva o hash do conteúdo)
    } catch {}
    await sharp(src)
      .rotate()
      .resize({ width, height: Math.round(width * 0.75), fit: "contain", background: "#ffffff" })
      .flatten({ background: "#ffffff" })
      .webp({ quality: 82 })
      .toFile(target);
  }
  return { width: meta.width ?? null, height: meta.height ?? null };
}

export async function syncImages(sourceDir: string, outDir: string) {
  await mkdir(outDir, { recursive: true });
  const files = await walk(sourceDir);
  const parsed = files
    .map((f) => ({ file: f, rel: path.relative(sourceDir, f), info: parseImageName(path.basename(f)) }))
    .filter((x) => x.info);

  const codes = [...new Set(parsed.map((p) => p.info!.codeNorm))];
  const productRows = codes.length
    ? await db.select({ id: products.id, codeNorm: products.codeNorm }).from(products).where(inArray(products.codeNorm, codes))
    : [];
  const productByCode = new Map(productRows.map((p) => [p.codeNorm, p.id]));

  const existing = new Map((await db.select().from(productImages)).map((r) => [r.sourcePath, r]));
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
    const dims = await renderVariants(data, hash, outDir);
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

  // Arquivos apagados do FTP saem do catálogo.
  const removed = seen.length
    ? await db.delete(productImages).where(notInArray(productImages.sourcePath, seen)).returning({ id: productImages.id })
    : await db.delete(productImages).returning({ id: productImages.id });

  return { files: parsed.length, created, updated, removed: removed.length, orphans };
}
