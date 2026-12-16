import ExcelJS from "exceljs";
import type { Position } from "@/lib/labels";
import type { DraftRow, DraftSheet } from "./application-draft";

const COLS = [
  { h: "MONTADORA", w: 18 },
  { h: "MODELO", w: 28 },
  { h: "MOTOR", w: 22 },
  { h: "ANO DE", w: 9 },
  { h: "ATÉ", w: 9 },
  { h: "DESCRIÇÃO", w: 20 },
  { h: "COMBUSTÍVEL", w: 13 },
  { h: "LOCAL AR CABINE", w: 10 },
  { h: "AR CABINE", w: 11 },
  { h: "AR PRIMÁRIO", w: 12 },
  { h: "AR SEGURANÇA", w: 13 },
  { h: "LUBRIFICANTE", w: 13 },
  { h: "COMBUSTÍVEL2", w: 13 },
  { h: "DIREÇÃO", w: 10 },
  { h: "KIT", w: 10 },
  { h: "CONFERIR", w: 40 },
  { h: "TEXTO DA ABC", w: 80 },
];

const POSITION_COL: Record<Position, string> = {
  ar_cabine: "AR CABINE",
  ar_primario: "AR PRIMÁRIO",
  ar_seguranca: "AR SEGURANÇA",
  lubrificante: "LUBRIFICANTE",
  combustivel: "COMBUSTÍVEL2",
  direcao: "DIREÇÃO",
  kit: "KIT",
  // Sem coluna na planilha de aplicações: ficam de fora do rascunho
  hidraulico: "",
  separador_agua: "",
  secador_freio: "",
  separador_ar_oleo: "",
};

const SHEETS: DraftSheet[] = ["AUTO", "MOTO", "CAMINHÃO", "ONIBUS", "TRATOR", "COLHEITADEIRA", "OUTROS"];

/** Planilha no formato da planilha-modelo, pronta para a Starfil revisar e importar como complemento. */
export async function buildDraftWorkbook(rows: DraftRow[], productCount: number): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Starfil";
  const ins = wb.addWorksheet("LEIA-ME");
  ins.getColumn(1).width = 110;
  [
    "Aplicações a revisar: filtros que ainda não têm veículo cadastrado",
    "",
    `${productCount} filtros da base ABC que só têm o texto de aplicação, separados em ${rows.length} linhas (uma por veículo).`,
    "As linhas foram montadas automaticamente a partir da coluna APLICAÇÃO da ABC. É um rascunho: revise antes de importar.",
    "",
    "1. Confira montadora, modelo e motor. Quando o texto não dizia a montadora, ela veio do trecho anterior ou ficou vazia.",
    "2. Preencha ANO DE e ATÉ (a ABC quase não traz anos). ATÉ vazio ou > significa 'até hoje'.",
    "3. A coluna CONFERIR diz o que chamou atenção em cada linha. TEXTO DA ABC mostra o texto original. As duas são ignoradas na importação.",
    "4. Mova para a aba certa a linha que estiver no segmento errado (ex.: um trator na aba CAMINHÃO).",
    "5. A aba MOTO vai para a linha Motocicletas. A aba OUTROS tem máquinas, geradores e linha industrial. O site ainda não tem segmento para eles, e ela não é importada.",
    "",
    "Para importar: no admin, Importar planilha, envie este arquivo e escolha 'Complemento: só os filtros desta planilha'.",
    "Assim as aplicações dos filtros que já estão no site não são apagadas.",
  ].forEach((t, i) => {
    const r = ins.addRow([t]);
    if (i === 0) r.font = { bold: true, size: 14 };
  });

  for (const name of SHEETS) {
    const list = rows.filter((r) => r.sheet === name);
    if (!list.length) continue;
    const ws = wb.addWorksheet(name, { views: [{ state: "frozen", ySplit: 2 }] });
    ws.addRow([`Rascunho gerado da base ABC: revisar antes de importar (${list.length} linhas)`]).font = { italic: true };
    const hr = ws.addRow(COLS.map((c) => c.h));
    hr.eachCell((c) => {
      c.font = { bold: true, color: { argb: "FFFFFFFF" } };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF17181A" } };
    });
    COLS.forEach((c, i) => (ws.getColumn(i + 1).width = c.w));
    ws.autoFilter = { from: { row: 2, column: 1 }, to: { row: 2, column: COLS.length } };
    for (const r of list) {
      const values: Record<string, string> = {
        MONTADORA: r.manufacturer,
        MODELO: r.model,
        MOTOR: r.engine,
        "ANO DE": r.yearFrom,
        "ATÉ": r.yearTo,
        COMBUSTÍVEL: r.fuel,
        [POSITION_COL[r.position ?? "ar_primario"]]: r.code,
        CONFERIR: r.check.join("; "),
        "TEXTO DA ABC": r.source,
      };
      const row = ws.addRow(COLS.map((c) => values[c.h] ?? ""));
      row.getCell(COLS.length).alignment = { wrapText: false };
      if (r.check.length) row.getCell(COLS.length - 1).font = { color: { argb: "FFA00C24" } };
    }
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}
