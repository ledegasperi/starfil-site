/**
 * Importa a planilha do catálogo pela linha de comando.
 * Uso: npm run import -- caminho/para/planilha.xlsx [--dry-run]
 */
import "dotenv/config";
import { readFileSync } from "node:fs";
import path from "node:path";
import { parseLegacyWorkbook } from "@/lib/import/legacy";
import { readWorkbook } from "@/lib/import/xlsx";

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--"));
const dryRun = args.includes("--dry-run");
if (!file) {
  console.error("Uso: npm run import -- planilha.xlsx [--dry-run]");
  process.exit(1);
}

const sheets = await readWorkbook(readFileSync(file));
const parsed = parseLegacyWorkbook(sheets);
const errors = parsed.issues.filter((i) => i.level === "erro");
const warnings = parsed.issues.filter((i) => i.level === "aviso");

console.log(`Abas lidas: ${parsed.stats.sheets}  Linhas: ${parsed.stats.rows}`);
console.log(`Veículos: ${parsed.stats.vehicles}  Aplicações: ${parsed.stats.applications}  Códigos: ${parsed.stats.codes}`);
console.log(`Erros: ${errors.length}  Avisos: ${warnings.length}`);
const byMessage = new Map<string, number>();
for (const i of parsed.issues) {
  const key = `${i.level}: ${i.message.replace(/"[^"]*"/g, '"…"')}`;
  byMessage.set(key, (byMessage.get(key) ?? 0) + 1);
}
for (const [k, n] of [...byMessage].sort((a, b) => b[1] - a[1])) console.log(`  ${n}× ${k}`);

if (dryRun) process.exit(0);

const { applyLegacyImport } = await import("@/lib/import/apply");
const result = await applyLegacyImport(parsed, { fileName: path.basename(file) });
console.log("Gravado:", result);
process.exit(0);
