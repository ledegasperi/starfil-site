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
function decimalComma(v: string) {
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
      const code = (r[codeCol] ?? "").replace(/\*+$/, "").trim();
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
