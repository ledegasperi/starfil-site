/**
 * Monta fixtures/amostra-legado.xlsx a partir de fixtures/amostra-legado.tsv,
 * imitando a planilha pública do site atual (título na linha 1, cabeçalho na
 * linha 2, anos como número). Uso: npm run fixture
 */
import ExcelJS from "exceljs";
import { readFileSync } from "node:fs";
import path from "node:path";

const dir = path.join(process.cwd(), "fixtures");
const tsv = readFileSync(path.join(dir, "amostra-legado.tsv"), "utf8");

const wb = new ExcelJS.Workbook();
let ws: ExcelJS.Worksheet | null = null;
for (const line of tsv.split("\n")) {
  if (line.startsWith("### ")) {
    ws = wb.addWorksheet(line.slice(4).trim());
    ws.addRow(["Encontre sua montadora, modelo e informações específicas"]);
    continue;
  }
  if (!ws || !line.trim()) continue;
  ws.addRow(line.split("\t").map((c) => (/^\d+$/.test(c) ? Number(c) : c)));
}
await wb.xlsx.writeFile(path.join(dir, "amostra-legado.xlsx"));
console.log("fixtures/amostra-legado.xlsx gerado");
