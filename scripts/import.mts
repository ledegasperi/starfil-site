/**
 * Importa uma planilha pela linha de comando. O formato é detectado sozinho:
 * base de equivalências (coluna "Código STARFIL") ou planilha de aplicações.
 * Uso: npm run import -- caminho/para/planilha.xlsx [--dry-run] [--complemento]
 * --complemento: planilha de aplicações que só complementa (mantém os outros filtros).
 */
import "dotenv/config";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { ImportIssue } from "@/db/schema";
import { isEquivalenceSheet, parseEquivalenceWorkbook } from "@/lib/import/equivalences";
import { parseLegacyWorkbook } from "@/lib/import/legacy";
import { hasProductSheets, parseProductSheets } from "@/lib/import/products-sheet";
import { readWorkbook } from "@/lib/import/xlsx";

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--"));
const dryRun = args.includes("--dry-run");
const merge = args.includes("--complemento");
if (!file) {
  console.error("Uso: npm run import -- planilha.xlsx [--dry-run]");
  process.exit(1);
}

function report(stats: Record<string, number>, issues: ImportIssue[]) {
  console.log(Object.entries(stats).map(([k, v]) => `${k}: ${v}`).join("  "));
  const byMessage = new Map<string, number>();
  for (const i of issues) {
    const key = `${i.level}: ${i.message.replace(/"[^"]*"/g, '"…"').replace(/\b[A-Z]{2,}\d[\w/]*/g, "…").replace(/linha \d+/g, "linha …")}`;
    byMessage.set(key, (byMessage.get(key) ?? 0) + 1);
  }
  for (const [k, n] of [...byMessage].sort((a, b) => b[1] - a[1])) console.log(`  ${n}× ${k}`);
}

const sheets = await readWorkbook(readFileSync(file));
const { applyEquivalenceImport, applyLegacyImport } = dryRun ? ({} as never) : await import("@/lib/import/apply");
if (sheets.some(isEquivalenceSheet)) {
  const parsed = parseEquivalenceWorkbook(sheets);
  console.log("Formato: base de equivalências");
  report(parsed.stats, parsed.issues);
  if (!dryRun) console.log("Gravado:", await applyEquivalenceImport(parsed, { fileName: path.basename(file) }));
} else {
  const parsed = parseLegacyWorkbook(sheets);
  const prod = hasProductSheets(sheets) ? parseProductSheets(sheets) : null;
  const hasProd = !!prod && prod.products.length + prod.specs.length > 0;
  if (parsed.stats.vehicles > 0 || !hasProd) {
    console.log("Formato: planilha de aplicações");
    report(parsed.stats, parsed.issues);
    if (!dryRun) console.log("Gravado:", await applyLegacyImport(parsed, { fileName: path.basename(file), mode: merge ? "merge" : "replace" }));
  }
  if (hasProd) {
    console.log("Abas PRODUTOS / ESPECIFICAÇÕES");
    report(prod!.stats, prod!.issues);
    const { applyProductSheets } = await import("@/lib/import/apply");
    if (!dryRun) console.log("Gravado:", await applyProductSheets(prod!, { fileName: path.basename(file) }));
  }
}
process.exit(0);
