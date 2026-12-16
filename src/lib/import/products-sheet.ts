/**
 * Abas PRODUTOS e ESPECIFICAÇÕES da planilha-modelo.
 *  PRODUTOS: CÓDIGO, TIPO, DESCRIÇÃO, STATUS, SUBSTITUÍDO POR, EAN
 *  ESPECIFICAÇÕES: CÓDIGO e uma coluna por campo, com a unidade entre
 *  parênteses: "ALTURA (mm)" vira o campo Altura, unidade mm.
 * Célula vazia não muda nada; "-" apaga o valor que estava no site.
 */
import type { ImportIssue } from "@/db/schema";
import { normalizeCode, slugify } from "@/lib/codes";
import type { Position } from "@/lib/labels";
import { positionFromType } from "./equivalences";
import type { SheetRows } from "./legacy";

export type ProductStatus = "ativo" | "lancamento" | "fora_de_linha" | "em_desenvolvimento";

export type ProductRow = {
  row: number;
  code: string;
  position: Position | null;
  description: string | null;
  status: ProductStatus | null;
  replacedBy: string | null;
  /** Colunas LINHA e APLICAÇÃO (TEXTO), da exportação do site. */
  line?: string | null;
  summary?: string | null;
};

export type SpecRow = { row: number; code: string; key: string; label: string; unit: string | null; value: string | null; sort: number };

export type RefRow = { row: number; code: string; brand: string; refCode: string; isOriginal: boolean };

export type ProductSheetResult = {
  products: ProductRow[];
  specs: SpecRow[];
  refs: RefRow[];
  issues: ImportIssue[];
  stats: { products: number; specProducts: number; specValues: number; fields: number; refs: number };
};

function plain(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/\s+/g, " ").trim();
}

const SHORT_TYPES: Record<string, Position> = {
  AR: "ar_primario",
  "AR PRIMARIO": "ar_primario",
  "AR SEGURANCA": "ar_seguranca",
  SEGURANCA: "ar_seguranca",
  CABINE: "ar_cabine",
  OLEO: "lubrificante",
  LUBRIFICANTE: "lubrificante",
  COMBUSTIVEL: "combustivel",
  DIRECAO: "direcao",
  KIT: "kit",
};

const STATUS: Record<string, ProductStatus> = {
  "EM LINHA": "ativo",
  ATIVO: "ativo",
  LANCAMENTO: "lancamento",
  "FORA DE LINHA": "fora_de_linha",
  "EM DESENVOLVIMENTO": "em_desenvolvimento",
};

/** Unidades escritas de jeitos diferentes ficam iguais no site. */
const UNITS: Record<string, string> = { MM: "mm", CM: "cm", KG: "kg", G: "g", BAR: "bar", PSI: "psi", POL: "pol", "\"": "pol", L: "L", M: "m" };

export function parseSpecHeader(h: string): { key: string; label: string; unit: string | null } | null {
  const m = h.trim().match(/^(.*?)\s*(?:\(([^)]*)\))?\s*$/);
  if (!m || !m[1]) return null;
  const name = m[1].trim();
  const label = name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();
  const rawUnit = m[2]?.trim() ?? null;
  const unit = rawUnit ? (UNITS[plain(rawUnit)] ?? rawUnit) : null;
  return { key: slugify(name), label, unit };
}

const TABS = ["PRODUTOS", "ESPECIFICACOES", "EQUIVALENCIAS"];

/** O Excel guarda 100,5 como número e ele chega aqui como "100.5": volta para vírgula. */
export function decimalComma(v: string) {
  return /^-?\d+\.\d+$/.test(v) ? v.replace(".", ",") : v;
}

/** Códigos de exemplo da planilha-modelo. */
export const isExampleCode = (code: string) => /^EX\d{3}$/i.test(code.trim());

function headerRow(rows: string[][]) {
  return rows.findIndex((r, i) => i < 10 && r.some((c) => ["CODIGO", "CODIGO STARFIL"].includes(plain(c ?? ""))));
}

export function hasProductSheets(sheets: SheetRows[]) {
  return sheets.some((s) => TABS.includes(plain(s.name)));
}

export function parseProductSheets(sheets: SheetRows[]): ProductSheetResult {
  const issues: ImportIssue[] = [];
  const products: ProductRow[] = [];
  const specs: SpecRow[] = [];
  const refs: RefRow[] = [];
  const isExample = isExampleCode;

  for (const sheet of sheets) {
    const name = plain(sheet.name);
    if (!TABS.includes(name)) continue;
    const h = headerRow(sheet.rows);
    if (h < 0) {
      issues.push({ sheet: sheet.name, row: 0, level: "erro", message: "Cabeçalho não encontrado (coluna CÓDIGO)" });
      continue;
    }
    const header = sheet.rows[h].map((c) => (c ?? "").toString());
    const codeCol = header.findIndex((c) => plain(c).startsWith("CODIGO"));

    for (let i = h + 1; i < sheet.rows.length; i++) {
      const r = sheet.rows[i].map((c) => (c ?? "").toString().trim());
      const code = (r[codeCol] ?? "").replace(/\*/g, "").trim();
      if (!code) continue;
      const row = i + 1;
      if (isExample(code)) {
        issues.push({ sheet: sheet.name, row, level: "aviso", message: `Linha de exemplo ${code}: ignorada` });
        continue;
      }

      if (name === "EQUIVALENCIAS") {
        const get = (label: string) => {
          const idx = header.findIndex((c) => plain(c) === label);
          return idx < 0 ? "" : (r[idx] ?? "");
        };
        const brand = get("MARCA");
        const refCode = get("CODIGO DA MARCA");
        if (!brand || !refCode) {
          issues.push({ sheet: sheet.name, row, level: "erro", message: "Linha sem MARCA ou CÓDIGO DA MARCA: ignorada" });
          continue;
        }
        refs.push({ row, code, brand, refCode, isOriginal: plain(get("TIPO")).startsWith("ORIGINAL") });
      } else if (name === "PRODUTOS") {
        const get = (label: string) => {
          const idx = header.findIndex((c) => plain(c).startsWith(label));
          return idx < 0 ? "" : (r[idx] ?? "");
        };
        const typeRaw = get("TIPO");
        const position = typeRaw ? (SHORT_TYPES[plain(typeRaw)] ?? positionFromType(typeRaw)) : null;
        if (typeRaw && !position) issues.push({ sheet: sheet.name, row, level: "aviso", message: `Tipo "${typeRaw}" não reconhecido` });
        const statusRaw = get("STATUS");
        const status = statusRaw ? (STATUS[plain(statusRaw)] ?? null) : null;
        if (statusRaw && !status) issues.push({ sheet: sheet.name, row, level: "aviso", message: `Status "${statusRaw}" não reconhecido` });
        products.push({
          row,
          code,
          position,
          description: get("DESCRICAO") || null,
          status,
          replacedBy: get("SUBSTITUIDO") || null,
          line: get("LINHA") || null,
          summary: get("APLICACAO") || null,
        });
        const ean = get("EAN");
        if (ean) specs.push({ row, code, key: "ean", label: "EAN", unit: null, value: ean, sort: 90 });
      } else {
        header.forEach((hcell, c) => {
          if (c === codeCol || !hcell.trim()) return;
          const spec = parseSpecHeader(hcell);
          const raw = r[c] ?? "";
          if (!spec || !raw) return;
          specs.push({ row, code, ...spec, value: raw === "-" ? null : decimalComma(raw), sort: c });
        });
      }
    }
  }

  const specCodes = new Set(specs.map((s) => normalizeCode(s.code)));
  return {
    products,
    specs,
    refs,
    issues,
    stats: {
      products: products.length,
      specProducts: specCodes.size,
      specValues: specs.filter((s) => s.value !== null).length,
      fields: new Set(specs.map((s) => s.key)).size,
      refs: refs.length,
    },
  };
}

/**
 * Planilha de especificações da Starfil ("Produtos-specs.xlsx", 16/12/2026):
 * Starfil, descrições (PT/ES/EN), grupo, campos de lançamento e as medidas
 * Altura, Diâmetro Externo, Diâmetro Interno, Largura, Comprimento (mm),
 * Rosca, Peso e Peso Bruto (kg). Múltiplo não vai para o site.
 * O "*" no fim do código sai; "-" conta como vazio (pedido do Leandro).
 */
const SPEC_BASE_COLUMNS: Record<string, string> = {
  ALTURA: "Altura (mm)",
  "DIAMETRO EXTERNO": "Diâmetro externo (mm)",
  "DIAMETRO INTERNO": "Diâmetro interno (mm)",
  LARGURA: "Largura (mm)",
  COMPRIMENTO: "Comprimento (mm)",
  ROSCA: "Rosca",
  PESO: "Peso (kg)",
  "PESO BRUTO": "Peso bruto (kg)",
};

export function isSpecsBaseSheet(sheet: SheetRows) {
  const h = (sheet.rows[0] ?? []).map((c) => plain(c ?? ""));
  return h.includes("STARFIL") && h.includes("ALTURA") && h.includes("DESCRICAO DO PRODUTO");
}

export function parseSpecsBase(sheets: SheetRows[]): ProductSheetResult {
  const issues: ImportIssue[] = [];
  const products = new Map<string, ProductRow>();
  const specs = new Map<string, SpecRow>();
  for (const sheet of sheets.filter(isSpecsBaseSheet)) {
    const header = sheet.rows[0].map((c) => plain(c ?? ""));
    const codeCol = header.indexOf("STARFIL");
    const typeCol = header.indexOf("DESCRICAO DO PRODUTO");
    const specCols = header
      .map((h, i) => ({ i, def: SPEC_BASE_COLUMNS[h] ? parseSpecHeader(SPEC_BASE_COLUMNS[h]) : null }))
      .filter((c): c is { i: number; def: NonNullable<ReturnType<typeof parseSpecHeader>> } => !!c.def);
    sheet.rows.slice(1).forEach((r, k) => {
      const row = k + 2;
      const code = (r[codeCol] ?? "").replace(/\*/g, "").replace(/\s+/g, "");
      if (!code || code === "-") return;
      const norm = normalizeCode(code);
      const type = (r[typeCol] ?? "").trim();
      const position = type && type !== "-" ? positionFromType(type) : null;
      if (type && type !== "-" && !position) issues.push({ sheet: sheet.name, row, level: "aviso", message: `Tipo "${type}" não reconhecido` });
      if (!products.has(norm)) products.set(norm, { row, code, position, description: null, status: null, replacedBy: null });
      specCols.forEach(({ i, def }, sort) => {
        const raw = (r[i] ?? "").trim();
        if (!raw || /^-+$/.test(raw)) return;
        const value = decimalComma(raw);
        const prev = specs.get(`${norm}|${def.key}`);
        if (prev && prev.value !== value) {
          issues.push({ sheet: sheet.name, row, level: "aviso", message: `${code} aparece de novo com ${def.label} diferente (${prev.value} e ${value}): ficou o último` });
        }
        specs.set(`${norm}|${def.key}`, { row, code, key: def.key, label: def.label, unit: def.unit, value, sort: sort + 1 });
      });
    });
  }
  const specList = [...specs.values()];
  return {
    products: [...products.values()],
    specs: specList,
    refs: [],
    issues,
    stats: {
      products: products.size,
      specProducts: new Set(specList.map((s) => normalizeCode(s.code))).size,
      specValues: specList.length,
      fields: new Set(specList.map((s) => s.key)).size,
      refs: 0,
    },
  };
}
