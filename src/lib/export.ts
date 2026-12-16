import "server-only";
import ExcelJS from "exceljs";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { POSITIONS, STATUS_LABELS, type Position, type Segment } from "@/lib/labels";

/**
 * Exporta o catálogo inteiro no formato da planilha-modelo (as mesmas abas e
 * colunas que o importador lê). A planilha pode ser editada e importada de volta.
 */

const SEGMENT_SHEETS: [Segment, string][] = [
  ["auto", "AUTO"],
  ["moto", "MOTO"],
  ["caminhao", "CAMINHÃO"],
  ["onibus", "ONIBUS"],
  ["trator", "TRATOR"],
  ["colheitadeira", "COLHEITADEIRA"],
  ["industrial", "INDUSTRIAL"],
];

const VEHICLE_COLS: { h: string; w: number }[] = [
  { h: "MONTADORA", w: 18 },
  { h: "MODELO", w: 28 },
  { h: "MOTOR", w: 24 },
  { h: "ANO DE", w: 9 },
  { h: "ATÉ", w: 9 },
  { h: "DESCRIÇÃO", w: 24 },
  { h: "COMBUSTÍVEL", w: 13 },
  { h: "LOCAL AR CABINE", w: 10 },
];

/** Coluna de cada tipo de filtro nas abas de aplicações. */
const POSITION_COLS: [Position, string][] = [
  ["ar_cabine", "AR CABINE"],
  ["ar_primario", "AR PRIMÁRIO"],
  ["ar_seguranca", "AR SEGURANÇA"],
  ["lubrificante", "LUBRIFICANTE"],
  ["combustivel", "COMBUSTÍVEL2"],
  ["direcao", "DIREÇÃO"],
  ["kit", "KIT"],
  ["hidraulico", "HIDRÁULICO"],
  ["separador_agua", "SEPARADOR DE ÁGUA"],
  ["secador_freio", "SECADOR DO FREIO"],
  ["separador_ar_oleo", "SEPARADOR AR/ÓLEO"],
];

type VehicleRow = {
  segment: Segment;
  manufacturer: string;
  model: string;
  engine: string | null;
  version: string | null;
  fuel: string | null;
  year_from: number | null;
  month_from: number | null;
  year_to: number | null;
  month_to: number | null;
  cabin: string | null;
  filters: { p: Position; c: string }[] | null;
};

function year(y: number | null, m: number | null): string | number {
  if (!y) return "";
  return m ? `${String(m).padStart(2, "0")}/${y}` : y;
}

function sheet(wb: ExcelJS.Workbook, name: string, title: string, cols: { h: string; w: number }[]) {
  const ws = wb.addWorksheet(name, { views: [{ state: "frozen", ySplit: 2 }] });
  ws.addRow([title]).font = { italic: true };
  const hr = ws.addRow(cols.map((c) => c.h));
  hr.eachCell((c) => {
    c.font = { bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF17181A" } };
  });
  cols.forEach((c, i) => (ws.getColumn(i + 1).width = c.w));
  ws.autoFilter = { from: { row: 2, column: 1 }, to: { row: 2, column: cols.length } };
  return ws;
}

export async function buildCatalogExport(): Promise<{ data: Buffer; stats: Record<string, number> }> {
  const [vehicles, products, specs, refs, kits] = await Promise.all([
    db.execute<VehicleRow>(sql`
      select v.segment, m.name as manufacturer, v.model, v.engine, v.version, v.fuel,
        v.year_from, v.month_from, v.year_to, v.month_to, v.cabin_filter_location as cabin,
        (select json_agg(json_build_object('p', a.position, 'c', p.code) order by p.code)
           from applications a join products p on p.id = a.product_id where a.vehicle_id = v.id) as filters
      from vehicles v join manufacturers m on m.id = v.manufacturer_id
      order by m.name, v.model, v.year_from nulls first, v.engine, v.version
    `),
    db.execute<{ code: string; position: Position | null; description: string | null; status: keyof typeof STATUS_LABELS; replaced: string | null; line: string | null; summary: string | null }>(sql`
      select p.code, p.position, p.description, p.status, r.code as replaced, p.line, p.application_summary as summary
      from products p left join products r on r.id = p.replaced_by_id
      order by p.code
    `),
    db.execute<{ code: string; key: string; label: string; unit: string | null; value: string; sort: number }>(sql`
      select p.code, s.key, s.label, s.unit, s.value, s.sort
      from product_specs s join products p on p.id = s.product_id
      order by p.code, s.sort
    `),
    db.execute<{ code: string; brand: string; ref: string; original: boolean }>(sql`
      select p.code, c.brand, c.code as ref, c.is_original as original
      from cross_references c join products p on p.id = c.product_id
      order by p.code, c.is_original, c.brand, c.code
    `),
    db.execute<{ kit: string; parts: string }>(sql`
      select k.code as kit, string_agg(c.code, ' + ' order by case c.position when 'ar_primario' then 0 else 1 end, c.code) as parts
      from kit_items ki join products k on k.id = ki.kit_id join products c on c.id = ki.component_id
      group by k.code order by k.code
    `),
  ]);

  const wb = new ExcelJS.Workbook();
  wb.creator = "Starfil";
  const date = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });
  const ins = wb.addWorksheet("LEIA-ME");
  ins.getColumn(1).width = 110;
  [
    "Catálogo Starfil: exportação completa do site",
    "",
    `Gerada em ${date}. ${products.length} filtros, ${vehicles.length} veículos, ${refs.length} equivalências e originais, ${specs.length} especificações.`,
    "Mesmo formato da planilha-modelo: pode editar e importar de volta no admin (Importar planilha).",
    "",
    "Abas de aplicações (AUTO, MOTO, CAMINHÃO, ONIBUS, TRATOR, COLHEITADEIRA, INDUSTRIAL): uma linha por veículo, o código Starfil em cada coluna de filtro.",
    "   Mais de um filtro do mesmo tipo no veículo: códigos separados por ' / '. ATÉ com > significa 'até hoje'.",
    "PRODUTOS: tipo, descrição, situação, substituto, linha e o texto de aplicação (o resumo que veio da base ABC).",
    "ESPECIFICAÇÕES: cada coluna depois de CÓDIGO é um campo do site, com a unidade entre parênteses.",
    "EQUIVALÊNCIAS: uma por linha; TIPO = concorrente ou original.",
    "KITS: só para consulta (os kits são montados a partir da base ABC); esta aba não é importada.",
    "",
    "Ao importar: 'Sim' em Sobrescrever troca os dados dos filtros da planilha pelos dela; 'Não' só acrescenta o que é novo.",
    "Célula vazia não muda nada; '-' apaga o valor no site.",
  ].forEach((t, i) => {
    const r = ins.addRow([t]);
    if (i === 0) r.font = { bold: true, size: 14 };
  });

  const usedPositions = new Set(vehicles.flatMap((v) => (v.filters ?? []).map((f) => f.p)));
  // As colunas da planilha-modelo sempre; as dos tipos novos só quando têm aplicação
  const posCols = POSITION_COLS.filter(([p], i) => i < 7 || usedPositions.has(p));
  for (const [segment, name] of SEGMENT_SHEETS) {
    const list = vehicles.filter((v) => v.segment === segment);
    if (!list.length) continue;
    const ws = sheet(wb, name, `Aplicações: uma linha por veículo, código Starfil em cada coluna de filtro (${list.length} veículos)`, [
      ...VEHICLE_COLS,
      ...posCols.map(([, h]) => ({ h, w: 13 })),
    ]);
    for (const v of list) {
      const byPos = new Map<Position, string[]>();
      for (const f of v.filters ?? []) byPos.set(f.p, [...(byPos.get(f.p) ?? []), f.c]);
      ws.addRow([
        v.manufacturer,
        v.model,
        v.engine ?? "",
        year(v.year_from, v.month_from),
        v.year_from || v.year_to ? (v.year_to ? year(v.year_to, v.month_to) : ">") : "",
        v.version ?? "",
        v.fuel ?? "",
        v.cabin ?? "",
        ...posCols.map(([p]) => (byPos.get(p) ?? []).join(" / ")),
      ]);
    }
  }

  const pws = sheet(wb, "PRODUTOS", "Produtos: um filtro por linha", [
    { h: "CÓDIGO", w: 14 },
    { h: "TIPO", w: 28 },
    { h: "DESCRIÇÃO", w: 40 },
    { h: "STATUS", w: 14 },
    { h: "SUBSTITUÍDO POR", w: 14 },
    { h: "LINHA", w: 16 },
    { h: "APLICAÇÃO (TEXTO)", w: 90 },
  ]);
  for (const p of products)
    pws.addRow([p.code, p.position ? POSITIONS[p.position] : "", p.description ?? "", STATUS_LABELS[p.status] ?? "", p.replaced ?? "", p.line ?? "", p.summary ?? ""]);

  // Uma coluna por campo, na ordem em que aparecem no site
  const fields = new Map<string, { header: string; sort: number; n: number }>();
  for (const s of specs) {
    const f = fields.get(s.key) ?? { header: s.unit ? `${s.label.toUpperCase()} (${s.unit})` : s.label.toUpperCase(), sort: s.sort, n: 0 };
    f.n++;
    fields.set(s.key, f);
  }
  const fieldKeys = [...fields.keys()].sort((a, b) => fields.get(a)!.sort - fields.get(b)!.sort || fields.get(b)!.n - fields.get(a)!.n);
  const sws = sheet(wb, "ESPECIFICAÇÕES", "Especificações: cada coluna depois de CÓDIGO vira um campo no site; unidade entre parênteses", [
    { h: "CÓDIGO", w: 14 },
    ...fieldKeys.map((k) => ({ h: fields.get(k)!.header, w: Math.max(12, fields.get(k)!.header.length + 2) })),
  ]);
  const byCode = new Map<string, Map<string, string>>();
  for (const s of specs) byCode.set(s.code, (byCode.get(s.code) ?? new Map()).set(s.key, s.value));
  for (const [code, vals] of byCode) {
    sws.addRow([
      code,
      ...fieldKeys.map((k) => {
        const v = vals.get(k);
        if (v === undefined) return "";
        const n = Number(v.replace(",", "."));
        return fields.get(k)!.header.endsWith(")") && /^\d+([.,]\d+)?$/.test(v) && Number.isFinite(n) ? n : v;
      }),
    ]);
  }

  const ews = sheet(wb, "EQUIVALÊNCIAS", "Equivalências: uma por linha; TIPO = concorrente ou original", [
    { h: "CÓDIGO STARFIL", w: 16 },
    { h: "MARCA", w: 20 },
    { h: "CÓDIGO DA MARCA", w: 22 },
    { h: "TIPO", w: 13 },
  ]);
  for (const r of refs) ews.addRow([r.code, r.brand, r.ref, r.original ? "original" : "concorrente"]);

  const kws = sheet(wb, "KITS", "Kits: filtros de cada kit (só consulta, não é importada)", [
    { h: "KIT", w: 16 },
    { h: "FILTROS", w: 30 },
  ]);
  for (const k of kits) kws.addRow([k.kit, k.parts]);

  const data = Buffer.from(await wb.xlsx.writeBuffer());
  return { data, stats: { products: products.length, vehicles: vehicles.length, refs: refs.length, specs: specs.length, kits: kits.length } };
}
