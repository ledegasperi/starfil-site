/**
 * Leitura da "Base de Dados Geral" da Starfil (Leandro, 16/12/2026): uma linha
 * por filtro × veículo, com tipo, EAN, tipo de aplicação, números originais,
 * montadora, veículo, motor, anos e uma coluna por concorrente.
 * Função pura: não toca no banco. Gera as três partes que o resto do
 * importador já sabe gravar: aplicações, equivalências e o EAN.
 *
 * Regras do Leandro: o "*" no fim do código Starfil sai; célula só com "-"
 * fica vazia.
 */
import type { ImportIssue } from "@/db/schema";
import { canonicalStarfilCode, normalizeCode } from "@/lib/codes";
import type { Position, Segment } from "@/lib/labels";
import { GENERIC_BRAND, parseCompetitorCell, positionFromType, type EquivProduct, type EquivResult } from "./equivalences";
import { parseYear, type LegacyResult, type LegacyVehicle, type SheetRows } from "./legacy";
import { canonicalManufacturer, splitManufacturerPrefix } from "./manufacturers";
import type { ProductSheetResult } from "./products-sheet";

function plain(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** "-", "N/A" e afins contam como célula vazia. */
function cell(v: string | undefined): string {
  const s = (v ?? "").replace(/\s+/g, " ").trim();
  return /^(-+|–|N\/?A|NA|#N\/A)$/i.test(s) ? "" : s;
}

type Field = "code" | "type" | "pack" | "ean" | "segment" | "original" | "maker" | "desc" | "model" | "engine" | "yearFrom" | "yearTo";

const FIELDS: Record<string, Field> = {
  STARFIL: "code",
  "CODIGO STARFIL": "code",
  DESCRICAO: "type",
  MULTIPLO: "pack",
  EAN13: "ean",
  EAN: "ean",
  "TIPO DE APLICACAO": "segment",
  "CODIGO ORIGINAL": "original",
  "FABRICANTE DO VEICULO": "maker",
  "DESCRICAO DO VEICULO": "desc",
  "MODELO VEICULO": "model",
  MOTOR: "engine",
  "ANO INICIAL": "yearFrom",
  "ANO FINAL": "yearTo",
};

const BRAND_LABELS: Record<string, string> = { JAPANPARTS: "Japanparts" };

export function isBaseGeralSheet(sheet: SheetRows): boolean {
  return sheet.rows.slice(0, 5).some((r) => {
    const cells = r.map((c) => plain(c ?? ""));
    return cells.includes("STARFIL") && cells.includes("TIPO DE APLICACAO") && cells.includes("FABRICANTE DO VEICULO");
  });
}

/** "Tipo de Aplicação" (com os erros de digitação da planilha) → linha de veículo do site. */
export function segmentFromApplicationType(type: string, vehicleText: string): Segment | null {
  const t = plain(type).replace(/[^A-Z ]/g, "");
  const v = plain(vehicleText);
  if (t.startsWith("IND")) return "industrial";
  if (t.startsWith("TR")) return /COLHE|COLHED/.test(v) ? "colheitadeira" : "trator";
  if (/^C(A|M)[A-Z]*N/.test(t) && t.includes("ONIBUS")) return /ONIBUS|\bBUS\b/.test(v) ? "onibus" : "caminhao";
  if (t.startsWith("LEVE") || t.startsWith("COMERCI")) return "auto";
  return null;
}

/** Linha comercial do filtro, pelo tipo de aplicação mais comum. */
function lineFromSegment(s: Segment): string {
  if (s === "auto") return "Leve";
  if (s === "industrial") return "Industrial e Marítima";
  return "Pesada";
}

/** Palavra só de letras (marca), sem dígitos. */
const BRAND_RE = /^[\p{L}][\p{L} .&'-]*$/u;
const hasDigit = (s: string) => /\d/.test(s);

function codesIn(text: string): string[] {
  return text
    .split(/[\s,;]+/)
    .map((c) => c.replace(/^[(:-]+|[):.-]+$/g, ""))
    .filter((c) => normalizeCode(c).length >= 3 && hasDigit(c));
}

/**
 * Números originais em texto livre, nos vários formatos da base:
 * "Volkswagen 1J0201511A", "M.BENZ : 0001801709", "360260A2 - Case",
 * "3903640 : CUMMINS / 364624 : SCANIA", "MB: 1   Iveco: 2", "ZF / 7632141102",
 * "Bobcat 5411656567/Caterpillar 081-3242", "CATERPILLAR1930589", "20946104".
 */
export function parseOriginalText(text: string): { brand: string; code: string }[] {
  const out: { brand: string; code: string }[] = [];
  // Partes: barra entre trechos, 2+ espaços, ou o início de "Marca:" no meio do texto
  const parts = text
    .replace(/\s{2,}/g, " / ")
    .replace(/(?<=\d\S*)\s+(?=[\p{L}][\p{L} .&-]{1,25}\s*:)/gu, " / ")
    .split(/\s*\/\s*/)
    .map((p) => p.trim())
    .filter(Boolean);
  let pending: string | null = null;
  let last: string | null = null;
  const push = (brand: string, codes: string[]) => {
    const b = canonicalManufacturer(brand);
    for (const code of codes) out.push({ brand: b, code });
    last = b;
  };
  for (const part of parts) {
    let m: RegExpMatchArray | null;
    if (!hasDigit(part)) {
      // Só a marca ("ZF", "CASE" de "CASE/CASE IH"): vale para os números seguintes
      if (BRAND_RE.test(part)) pending = part;
      continue;
    }
    if ((m = part.match(/^([\p{L}][\p{L} .&-]*?)\s*:\s*(.+)$/u))) push(m[1], codesIn(m[2]));
    else if ((m = part.match(/^(.*\d.*?)\s*[:-]\s*([\p{L}][\p{L} .&-]*)$/u)) && !hasDigit(m[2])) push(m[2], codesIn(m[1]));
    else if ((m = part.match(/^([\p{L}][\p{L}.&-]*(?: [\p{L}][\p{L}.&-]*){0,3})\s+(.*\d.*)$/u))) push(m[1], codesIn(m[2]));
    else if ((m = part.match(/^([\p{L}]{3,})(\d[\p{L}\d-]*)$/u)) && splitManufacturerPrefix(m[1])) push(m[1], [m[2]]);
    else {
      const codes = codesIn(part);
      if (pending) push(pending, codes);
      else if (last) push(last, codes);
      else for (const code of codes) out.push({ brand: GENERIC_BRAND, code });
    }
    pending = null;
  }
  return out;
}

/** Tira a montadora do começo do texto ("MERCEDES-BENZ OM 906 LA" → "OM 906 LA"). */
function stripMaker(text: string, maker: string, rawMaker: string): string {
  const t = text.replace(/^-\s*/, "").replace(/^CASE\s*\/\s*CASE IH\s+/i, "").trim();
  for (const m of [rawMaker, maker]) {
    if (m && plain(t).startsWith(plain(m) + " ")) return t.slice(m.length).trim();
  }
  const pre = splitManufacturerPrefix(t);
  if (pre && plain(pre.manufacturer) === plain(maker) && pre.rest) return pre.rest;
  return t;
}

export type BaseGeralResult = {
  legacy: LegacyResult;
  equiv: EquivResult;
  products: ProductSheetResult;
  issues: ImportIssue[];
  stats: {
    rows: number;
    rowsWithoutCode: number;
    eansWithoutCode: number;
    codes: number;
    starsRemoved: number;
    vehicles: number;
    applications: number;
    competitorRefs: number;
    originalRefs: number;
  };
};

export function parseBaseGeral(sheets: SheetRows[]): BaseGeralResult {
  const issues: ImportIssue[] = [];
  const vehicles = new Map<string, LegacyVehicle>();
  const products = new Map<string, EquivProduct & { segCount: Map<Segment, number>; refKeys: Set<string> }>();
  const eans = new Map<string, Set<string>>();
  const eansWithoutCode = new Set<string>();
  let rows = 0;
  let rowsWithoutCode = 0;
  const starred = new Set<string>();

  for (const sheet of sheets.filter(isBaseGeralSheet)) {
    const hIdx = sheet.rows.findIndex((r) => r.some((c) => plain(c ?? "") === "TIPO DE APLICACAO"));
    const header = sheet.rows[hIdx].map((c) => plain(c ?? ""));
    const col = new Map<Field, number>();
    const brandCols: { i: number; brand: string }[] = [];
    header.forEach((h, i) => {
      if (!h) return;
      const f = FIELDS[h];
      if (f) col.set(f, i);
      else brandCols.push({ i, brand: BRAND_LABELS[h.replace(/[^A-Z]/g, "")] ?? canonicalManufacturer(h) });
    });
    const get = (r: string[], f: Field) => (col.has(f) ? cell(r[col.get(f)!]) : "");

    // Descrições que são categoria, não modelo ("Caminhões", "Escavadoras Com Esteira"):
    // sem número e usadas por 3 ou mais montadoras
    const makersByDesc = new Map<string, Set<string>>();
    for (const r of sheet.rows.slice(hIdx + 1)) {
      const d = plain(get(r, "desc"));
      if (d && !hasDigit(d)) makersByDesc.set(d, (makersByDesc.get(d) ?? new Set()).add(plain(get(r, "maker"))));
    }
    const isCategory = (d: string) => (makersByDesc.get(plain(d))?.size ?? 0) >= 3;

    sheet.rows.slice(hIdx + 1).forEach((r, k) => {
      const row = hIdx + k + 2;
      if (r.every((c) => !cell(c))) return;
      rows++;
      const rawCode = get(r, "code");
      if (!rawCode) {
        rowsWithoutCode++;
        const ean = get(r, "ean");
        if (ean) eansWithoutCode.add(ean);
        return;
      }
      if (rawCode.includes("*")) starred.add(rawCode);
      const { code, oldCode } = canonicalStarfilCode(rawCode.replace(/\*/g, "").replace(/\s+/g, ""));
      const norm = normalizeCode(code);
      const type = get(r, "type");
      const position: Position | null = type ? positionFromType(type) : null;
      if (!position) {
        issues.push({ sheet: sheet.name, row, level: "erro", message: `Tipo "${type}" não reconhecido` });
        return;
      }

      const rawMaker = get(r, "maker");
      const maker = rawMaker ? canonicalManufacturer(rawMaker) : "Não informada";
      const desc = get(r, "desc");
      const modelCol = get(r, "model");
      let model: string;
      let version: string | null;
      if (desc && isCategory(desc) && modelCol) {
        model = stripMaker(modelCol, maker, rawMaker);
        version = null;
      } else {
        model = stripMaker(desc || modelCol, maker, rawMaker);
        version = desc ? modelCol || null : null;
      }
      const segment = segmentFromApplicationType(get(r, "segment"), `${desc} ${modelCol}`);
      if (!segment) {
        issues.push({ sheet: sheet.name, row, level: "erro", message: `Tipo de aplicação "${get(r, "segment")}" não reconhecido` });
        return;
      }
      if (!model) {
        issues.push({ sheet: sheet.name, row, level: "erro", message: "Sem modelo do veículo" });
        return;
      }
      const engine = stripMaker(get(r, "engine"), maker, rawMaker) || null;
      const yearText = (f: Field) => get(r, f).replace(/[\s,.-]+$/, "");
      const yf = parseYear(yearText("yearFrom"));
      const yt = parseYear(yearText("yearTo"));
      if (!yf) issues.push({ sheet: sheet.name, row, level: "aviso", message: `Ano inicial "${get(r, "yearFrom")}" não entendido: ficou sem ano` });
      if (!yt) issues.push({ sheet: sheet.name, row, level: "aviso", message: `Ano final "${get(r, "yearTo")}" não entendido: ficou sem ano` });

      const v = {
        sheet: sheet.name,
        row,
        segment,
        manufacturer: maker,
        model,
        engine,
        version,
        fuel: null,
        yearFrom: yf?.year ?? null,
        monthFrom: yf?.month ?? null,
        yearTo: yt?.year ?? null,
        monthTo: yt?.month ?? null,
        cabinFilterLocation: null,
      };
      const vk = [segment, plain(maker), plain(model), plain(engine ?? ""), plain(version ?? ""), v.yearFrom, v.monthFrom, v.yearTo, v.monthTo].join("|");
      const veh = vehicles.get(vk) ?? { ...v, filters: [] };
      if (!veh.filters.some((f) => normalizeCode(f.code) === norm && f.position === position)) {
        veh.filters.push({ position, code, ...(oldCode ? { oldCode } : {}) });
      }
      vehicles.set(vk, veh);

      // Produto: tipo, linha, equivalências e originais (somados de todas as linhas)
      const p =
        products.get(norm) ??
        ({
          row,
          sheet: sheet.name,
          code,
          line: null,
          position,
          typeLabel: type,
          packQty: null,
          applicationSummary: null,
          refs: [],
          segCount: new Map(),
          refKeys: new Set(),
        } as EquivProduct & { segCount: Map<Segment, number>; refKeys: Set<string> });
      p.segCount.set(segment, (p.segCount.get(segment) ?? 0) + 1);
      const addRef = (brand: string, refCode: string, isOriginal: boolean) => {
        const key = `${plain(brand)}|${normalizeCode(refCode)}`;
        if (!normalizeCode(refCode) || p.refKeys.has(key)) return;
        p.refKeys.add(key);
        p.refs.push({ brand, code: refCode, isOriginal });
      };
      for (const o of parseOriginalText(get(r, "original"))) addRef(o.brand, o.code, true);
      for (const b of brandCols) for (const c of parseCompetitorCell(b.brand, cell(r[b.i]))) addRef(c.brand, c.code, false);
      products.set(norm, p);

      const ean = get(r, "ean").replace(/\D/g, "");
      if (ean.length >= 8) eans.set(norm, (eans.get(norm) ?? new Set()).add(ean));
    });
  }

  const equivProducts: EquivProduct[] = [...products.values()].map(({ segCount, refKeys, ...p }) => {
    void refKeys;
    const top = [...segCount].sort((a, b) => b[1] - a[1])[0]?.[0];
    return { ...p, line: top ? lineFromSegment(top) : null };
  });
  for (const [norm, set] of eans) {
    if (set.size > 1) {
      const p = products.get(norm)!;
      issues.push({ sheet: p.sheet, row: p.row, level: "aviso", message: `${p.code} tem ${set.size} EAN diferentes: ficou o primeiro` });
    }
  }
  const specs = [...eans].map(([norm, set]) => ({
    code: products.get(norm)!.code,
    key: "ean",
    label: "EAN-13",
    value: [...set][0],
    unit: null,
    sort: 0,
  }));
  const vehicleList = [...vehicles.values()];
  const competitorRefs = equivProducts.reduce((n, p) => n + p.refs.filter((r) => !r.isOriginal).length, 0);
  const originalRefs = equivProducts.reduce((n, p) => n + p.refs.filter((r) => r.isOriginal).length, 0);
  const applications = vehicleList.reduce((n, v) => n + v.filters.length, 0);

  return {
    legacy: {
      vehicles: vehicleList,
      issues: [],
      stats: { sheets: 1, rows, vehicles: vehicleList.length, applications, codes: products.size },
    },
    equiv: {
      products: equivProducts,
      skippedCodes: [],
      issues: [],
      stats: {
        rows,
        products: equivProducts.length,
        competitorRefs,
        originalRefs,
        brands: new Set(equivProducts.flatMap((p) => p.refs.map((r) => r.brand))).size,
        originalBrandsInferred: 0,
        originalsWithoutBrand: equivProducts.reduce((n, p) => n + p.refs.filter((r) => r.isOriginal && r.brand === GENERIC_BRAND).length, 0),
        kits: 0,
      },
    },
    products: {
      products: [],
      specs: specs.map((x) => ({ ...x, row: products.get(normalizeCode(x.code))!.row })),
      refs: [],
      issues: [],
      stats: { products: 0, specProducts: specs.length, specValues: specs.length, fields: 1, refs: 0 },
    },
    issues,
    stats: {
      rows,
      rowsWithoutCode,
      eansWithoutCode: eansWithoutCode.size,
      codes: products.size,
      starsRemoved: starred.size,
      vehicles: vehicleList.length,
      applications,
      competitorRefs,
      originalRefs,
    },
  };
}
