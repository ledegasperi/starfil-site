import ExcelJS from "exceljs";
import type { SheetRows } from "./legacy";

function cellText(v: ExcelJS.CellValue): string {
  if (v == null) return "";
  if (typeof v === "string") return v;
  if (typeof v === "number") return String(v);
  if (typeof v === "boolean") return v ? "1" : "0";
  if (v instanceof Date) {
    // Datas formatadas no Excel: guardamos mês/ano, que é o que interessa para a faixa de anos.
    return `${v.getUTCMonth() + 1}/${v.getUTCFullYear()}`;
  }
  if (typeof v === "object") {
    if ("richText" in v) return v.richText.map((t) => t.text).join("");
    if ("result" in v) return cellText(v.result as ExcelJS.CellValue);
    if ("text" in v) return String(v.text);
    if ("error" in v) return "";
  }
  return String(v);
}

/** Lê um .xlsx e devolve cada aba como uma matriz de textos. */
export async function readWorkbook(data: ArrayBuffer | Buffer): Promise<SheetRows[]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(data as ArrayBuffer);
  const out: SheetRows[] = [];
  wb.eachSheet((ws) => {
    const rows: string[][] = [];
    for (let r = 1; r <= ws.rowCount; r++) {
      const row = ws.getRow(r);
      const cells: string[] = [];
      for (let c = 1; c <= Math.max(row.cellCount, ws.columnCount); c++) {
        cells.push(cellText(row.getCell(c).value).replace(/[\r\n\t]+/g, " ").trim());
      }
      rows.push(cells);
    }
    out.push({ name: ws.name, rows });
  });
  return out;
}
