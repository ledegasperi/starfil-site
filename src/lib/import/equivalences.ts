/**
 * Leitura da base de equivalências da Starfil ("ABC STARFIL.xlsx", 16/12/2026):
 * uma linha por filtro com código, linha, tipo, múltiplo, aplicação em texto,
 * números originais e uma coluna por marca concorrente.
 * Função pura: não toca no banco.
 */
import type { ImportIssue } from "@/db/schema";
import { normalizeCode } from "@/lib/codes";
import type { Position } from "@/lib/labels";
import type { SheetRows } from "./legacy";
import { canonicalManufacturer, manufacturersInText } from "./manufacturers";

export type EquivProduct = {
  row: number;
  sheet: string;
  code: string;
  line: string | null;
  position: Position | null;
  typeLabel: string | null;
  packQty: number | null;
  applicationSummary: string | null;
  refs: { brand: string; code: string; isOriginal: boolean }[];
  /** Só nos kits: primário (código antes de /KIT) e segurança (linha seguinte). */
  kitComponents?: { code: string; role: "primario" | "seguranca" }[];
};

export type EquivResult = {
  products: EquivProduct[];
  /** Códigos que não devem existir como produto próprio (caixas fechadas CX). */
  skippedCodes: string[];
  issues: ImportIssue[];
  stats: { rows: number; products: number; competitorRefs: number; originalRefs: number; brands: number; originalBrandsInferred: number; originalsWithoutBrand: number; kits: number };
};

function plain(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/\s+/g, " ")
    .trim();
}

const FIXED: Record<string, "code" | "line" | "type" | "pack" | "application" | "original"> = {
  "CODIGO STARFIL": "code",
  CODIGO: "code",
  LINHA: "line",
  TIPO: "type",
  MULTIPLO: "pack",
  EMBALAGEM: "pack",
  APLICACAO: "application",
  APLICACOES: "application",
  "N ORIGINAL": "original",
  "NO ORIGINAL": "original",
  "Nº ORIGINAL": "original",
  "NUMERO ORIGINAL": "original",
  ORIGINAL: "original",
};

/** Grafia de exibição das marcas das colunas. */
const BRAND_LABELS: Record<string, string> = {
  TECFIL: "Tecfil",
  WEGA: "Wega",
  DONALDSON: "Donaldson",
  FLEETGUARD: "Fleetguard",
  FRAM: "Fram",
  TURBO: "Turbo",
  MAHLE: "Mahle",
  MANN: "Mann",
  HENGST: "Hengst",
  VOX: "Vox",
  JAPANPARTS: "Japanparts",
  UNIFILTER: "Unifilter",
};

/** Marcas que aparecem escritas dentro da célula, fora da sua coluna (linha industrial). */
const INLINE_BRANDS = [
  "NEW HOLLAND", "JOHN DEERE", "HIFI", "XANFIL", "KELTEC", "ENGEMAI", "CASE", "LIUGONG", "CATERPILLAR", "KOMATSU",
  "BALDWIN", "SAKURA", "PARKER", "VOLVO", "SCANIA", "CUMMINS", "PERKINS", "ATLAS COPCO", "INGERSOLL RAND",
];

/**
 * Base ABC: cabeçalho com "Código STARFIL" e uma coluna por marca. A aba
 * EQUIVALÊNCIAS da planilha-modelo (uma equivalência por linha, com coluna
 * MARCA) não é a base ABC e é lida junto com PRODUTOS/ESPECIFICAÇÕES.
 */
export function isEquivalenceSheet(sheet: SheetRows): boolean {
  return sheet.rows.slice(0, 10).some((r) => {
    const cells = r.map((c) => plain(c ?? ""));
    return cells.includes("CODIGO STARFIL") && !cells.includes("MARCA") && !cells.includes("CODIGO DA MARCA");
  });
}

export function positionFromType(type: string): Position | null {
  const t = plain(type);
  if (t.includes("KIT")) return "kit";
  if (t.includes("SECADOR")) return "secador_freio";
  if (t.includes("SEPARADOR") && t.includes("AGUA")) return "separador_agua";
  if (t.includes("SEPARADOR") && t.includes("OLEO")) return "separador_ar_oleo";
  if (t.includes("PRIMARIO") && t.includes("SECUNDARIO")) return "kit";
  if (t.includes("OLEO") || t.includes("LUBRIFICANTE")) return "lubrificante";
  if (t.includes("COMBUSTIVEL")) return "combustivel";
  if (t.includes("DIRECAO")) return "direcao";
  if (t.includes("HIDRAULICO")) return "hidraulico";
  if (t.includes("CABINE") || t.includes("AR CONDICIONADO")) return "ar_cabine";
  if (t.includes("SECUNDARIO") || t.includes("SEGURANCA")) return "ar_seguranca";
  if (/\bAR\b/.test(t)) return "ar_primario";
  return null;
}

function titleCase(s: string) {
  return s
    .toLowerCase()
    .replace(/(^|[\s-])(\p{L})/gu, (_m, a: string, b: string) => a + b.toUpperCase())
    .trim();
}

/** Marca usada quando a ABC traz o número original sem dizer de qual montadora é. */
export const GENERIC_BRAND = "Montadora";

/** Formatos de número que só uma montadora usa; valem só se o texto de aplicação também a cita. */
const NUMBER_FORMATS: { brand: string; re: RegExp }[] = [
  { brand: "Mercedes-Benz", re: /^A\d{9,}$/ },
  { brand: "Honda", re: /^\d{5}[A-Z0-9]{3}\d{3}$/ },
  { brand: "John Deere", re: /^(AT|AH|AL|AR|RE|DQ)\d{4,}$/ },
];

/**
 * Descobre a montadora dos números originais que vieram sem marca, nesta ordem:
 * 1. o mesmo número aparece em outra linha da ABC com a marca (uma só);
 * 2. o texto de aplicação do filtro cita uma montadora só;
 * 3. o formato do número é de uma montadora citada no texto.
 * Devolve quantos foram resolvidos.
 */
export function inferOriginalBrands(products: EquivProduct[]): number {
  const known = new Map<string, Set<string>>();
  for (const p of products)
    for (const r of p.refs)
      if (r.isOriginal && r.brand !== GENERIC_BRAND) {
        const k = normalizeCode(r.code);
        known.set(k, (known.get(k) ?? new Set()).add(r.brand));
      }
  let resolved = 0;
  for (const p of products) {
    const inText = manufacturersInText(p.applicationSummary ?? "");
    for (const r of p.refs) {
      if (!r.isOriginal || r.brand !== GENERIC_BRAND) continue;
      const norm = normalizeCode(r.code);
      const same = known.get(norm);
      let brand: string | undefined;
      if (same?.size === 1) brand = [...same][0];
      else if (inText.size === 1) brand = [...inText][0];
      else brand = NUMBER_FORMATS.find((f) => f.re.test(norm) && inText.has(f.brand))?.brand;
      if (brand) {
        r.brand = brand;
        resolved++;
      }
    }
  }
  return resolved;
}

/**
 * "Citroen : 144499 Fiat : 1310636080 1310636 Peugeot : 1444A0" →
 * [{Citroen,144499}, {Fiat,1310636080}, {Fiat,1310636}, {Peugeot,1444A0}]
 */
export function parseOriginals(text: string): { brand: string; code: string }[] {
  const out: { brand: string; code: string }[] = [];
  const re = /([\p{L}][\p{L} .&-]*?)\s*:\s*([^:]*?)(?=\s+[\p{L}][\p{L} .&-]*?\s*:|$)/gu;
  for (const m of text.matchAll(re)) {
    const brand = canonicalManufacturer(m[1].replace(/\s+/g, " "));
    if (brand === "Filtro") continue; // "Filtro : FPE4327 SEGURANÇA" é anotação, não número original
    const raw = m[2].replace(/[,;]+\s*$/, "").trim();
    if (!raw) continue;
    let parts = raw.split(/\s*[,;/\n]\s*/).filter(Boolean);
    // Vários números separados só por espaço: separa quando todos parecem códigos inteiros.
    parts = parts.flatMap((p) => {
      const toks = p.split(/\s+/);
      return toks.length > 1 && toks.every((t) => t.length >= 6 && /\d/.test(t)) ? toks : [p];
    });
    // Sem dígito não é número de peça ("SCANIA", "SEGURANÇA" escritos na célula)
    for (const code of parts) if (normalizeCode(code).length >= 3 && /\d/.test(code)) out.push({ brand, code });
  }
  if (out.length === 0 && text.trim()) {
    // Sem "Marca :" — às vezes a marca vem colada ("FORD WD5T9601A"), às vezes não vem.
    const m = text.trim().match(/^([\p{L}]{3,}(?: [\p{L}]{3,})?)\s+(.*\d.*)$/u);
    const brand = m ? canonicalManufacturer(m[1]) : GENERIC_BRAND;
    const rest = m ? m[2] : text.trim();
    for (const code of rest.split(/[\s,;/]+/).filter((c) => normalizeCode(c).length >= 3 && /\d/.test(c))) out.push({ brand, code });
  }
  return out;
}

/** Célula de concorrente: um ou mais códigos; às vezes com outra marca escrita antes. */
export function parseCompetitorCell(columnBrand: string, cell: string): { brand: string; code: string }[] {
  const out: { brand: string; code: string }[] = [];
  for (const piece of cell.split(/\s*\n\s*|\s+\/\s+|\s*;\s*/).map((s) => s.trim()).filter(Boolean)) {
    const up = plain(piece);
    const inline = INLINE_BRANDS.find((b) => up.startsWith(b + " "));
    if (inline) {
      out.push({ brand: titleCase(inline), code: piece.slice(inline.length).trim() });
    } else if (normalizeCode(piece).length >= 2 && /\d/.test(piece)) {
      out.push({ brand: columnBrand, code: piece });
    }
  }
  return out;
}

export function parseEquivalenceWorkbook(sheets: SheetRows[]): EquivResult {
  const issues: ImportIssue[] = [];
  const byCode = new Map<string, EquivProduct>();
  const skippedCodes: string[] = [];
  /** Equivalências das linhas CX, somadas ao filtro base no fim (ex.: Tecfil ACP126 do CAB214). */
  const cxRefs: { base: string; refs: EquivProduct["refs"] }[] = [];
  let rows = 0;
  let pendingKit: EquivProduct | null = null;
  const unresolvedSecondaries: { kit: EquivProduct; row: number; refs: EquivProduct["refs"] }[] = [];

  /** Liga um filtro ao kit; as equivalências da linha do kit são do próprio filtro. */
  function addComponent(
    kit: EquivProduct,
    rawCode: string,
    role: "primario" | "seguranca",
    row: number,
    refs: EquivProduct["refs"],
    line: string,
    application: string,
  ) {
    const code = rawCode.replace(/\*/g, "").trim();
    const norm = normalizeCode(code);
    const existing = byCode.get(norm);
    const entry: EquivProduct = existing ?? {
      row,
      sheet: kit.sheet,
      code,
      line: line || null,
      position: role === "primario" ? "ar_primario" : "ar_seguranca",
      typeLabel: role === "primario" ? "Filtro do Ar Primário" : "Filtro do Ar Secundário/Segurança",
      packQty: null,
      applicationSummary: application || null,
      refs: [],
    };
    entry.refs.push(...refs);
    byCode.set(norm, entry);
    kit.kitComponents!.push({ code: entry.code, role });
  }

  for (const sheet of sheets) {
    if (!isEquivalenceSheet(sheet)) continue;
    const hIdx = sheet.rows.findIndex((r) => r.some((c) => plain(c ?? "") === "CODIGO STARFIL"));
    const header = sheet.rows[hIdx].map((c) => c ?? "");
    const cols = header.map((h) => {
      const p = plain(h).replace(/[º°.]/g, "").replace(/\s+/g, " ").trim();
      if (FIXED[p]) return { kind: FIXED[p] } as const;
      if (/ORIGINAL/.test(p)) return { kind: "original" } as const;
      if (!p) return null;
      return { kind: "brand", brand: BRAND_LABELS[p] ?? titleCase(h) } as const;
    });

    // Códigos de caixa fechada (CAB204CX60) repetem o filtro base: são ignorados
    // quando o código sem CX existe na planilha (decisão do Leandro, 16/12/2026).
    const codeIdx = cols.findIndex((c) => c?.kind === "code");
    const allCodes = new Set(
      sheet.rows.slice(hIdx + 1).map((r) => normalizeCode((r[codeIdx] ?? "").toString().replace(/\*+$/, ""))),
    );

    for (let i = hIdx + 1; i < sheet.rows.length; i++) {
      const r = sheet.rows[i].map((c) => (c ?? "").toString().trim());
      if (r.every((c) => !c)) continue;
      rows++;
      const excelRow = i + 1;
      const get = (k: string) => {
        const idx = cols.findIndex((c) => c?.kind === k);
        return idx < 0 ? "" : (r[idx] ?? "");
      };
      let code = get("code");
      const typeLabel = get("type") || null;
      const position = typeLabel ? positionFromType(typeLabel) : null;
      const rowRefs = (): EquivProduct["refs"] => {
        const refs: EquivProduct["refs"] = [];
        if (get("original")) parseOriginals(get("original")).forEach((o) => refs.push({ ...o, isOriginal: true }));
        cols.forEach((c, idx) => {
          if (c?.kind !== "brand" || !r[idx]) return;
          parseCompetitorCell(c.brand, r[idx]).forEach((x) => refs.push({ ...x, isOriginal: false }));
        });
        return refs;
      };

      // Kit: a linha "FPA184/KIT" traz o primário (FPA184) e a linha seguinte, o segurança.
      if (position === "kit" && pendingKit && !/\/KIT\*?$/i.test(code.replace(/\*/g, ""))) {
        const kit = pendingKit;
        pendingKit = null;
        const secCode = code.replace(/\*/g, "").trim();
        if (!secCode || /^#/.test(secCode)) {
          unresolvedSecondaries.push({ kit, row: excelRow, refs: rowRefs() });
          continue;
        }
        addComponent(kit, secCode, "seguranca", excelRow, rowRefs(), get("line"), get("application"));
        continue;
      }
      if (/\/KIT$/i.test(code.replace(/\*/g, "").trim())) {
        const kitCode = code.replace(/\*/g, "").trim();
        const primary = kitCode.replace(/\s*\/KIT$/i, "");
        const packRaw = get("pack");
        const pack = packRaw ? Number(packRaw.replace(",", ".")) : NaN;
        const kit: EquivProduct = {
          row: excelRow,
          sheet: sheet.name,
          code: kitCode,
          line: get("line") || null,
          position: "kit",
          typeLabel,
          packQty: Number.isFinite(pack) && pack > 0 ? pack : null,
          applicationSummary: get("application") || null,
          refs: [],
          kitComponents: [],
        };
        byCode.set(normalizeCode(kitCode), kit);
        addComponent(kit, primary, "primario", excelRow, rowRefs(), get("line"), get("application"));
        pendingKit = kit;
        continue;
      }
      pendingKit = null;

      if (!code || /^#/.test(code)) {
        issues.push({ sheet: sheet.name, row: excelRow, level: "erro", message: `Código inválido "${code || "vazio"}": linha ignorada` });
        continue;
      }
      if (code.endsWith("*")) {
        issues.push({ sheet: sheet.name, row: excelRow, level: "aviso", message: `Código "${code}" com asterisco: gravado sem o asterisco` });
        code = code.replace(/\*+$/, "").trim();
      }
      const cx = code.match(/^(.+?\d[A-Za-z]?)CX(\d+)$/i);
      if (cx) {
        if (allCodes.has(normalizeCode(cx[1]))) {
          issues.push({ sheet: sheet.name, row: excelRow, level: "aviso", message: `${code} é caixa fechada do ${cx[1]}: ignorado` });
          skippedCodes.push(code);
          const refs: EquivProduct["refs"] = [];
          cols.forEach((c, idx) => {
            if (c?.kind !== "brand" || !r[idx]) return;
            parseCompetitorCell(c.brand, r[idx]).forEach((x) => refs.push({ ...x, isOriginal: false }));
          });
          if (get("original")) parseOriginals(get("original")).forEach((o) => refs.push({ ...o, isOriginal: true }));
          cxRefs.push({ base: normalizeCode(cx[1]), refs });
          continue;
        }
        issues.push({ sheet: sheet.name, row: excelRow, level: "aviso", message: `${code} é caixa fechada, mas não existe ${cx[1]} na planilha: importado como está` });
      }
      const norm = normalizeCode(code);

      const prev = byCode.get(norm);
      if (prev) {
        issues.push({ sheet: sheet.name, row: excelRow, level: "aviso", message: `Código ${code} repetido: equivalências somadas às da linha ${prev.row}` });
      }

      const refs = rowRefs();

      const packRaw = get("pack");
      const pack = packRaw ? Number(packRaw.replace(",", ".")) : NaN;
      const entry: EquivProduct = prev ?? {
        row: excelRow,
        sheet: sheet.name,
        code,
        line: get("line") || null,
        position,
        typeLabel,
        packQty: Number.isFinite(pack) && pack > 0 ? pack : null,
        applicationSummary: get("application") || null,
        refs: [],
      };
      entry.refs.push(...refs);
      if (!entry.applicationSummary) entry.applicationSummary = get("application") || null;
      byCode.set(norm, entry);
    }
  }

  for (const { base, refs } of cxRefs) byCode.get(base)?.refs.push(...refs);

  // Linha do segurança sem código (#NAME? na ABC): acha o filtro pelas equivalências.
  for (const u of unresolvedSecondaries) {
    const keys = new Set(u.refs.filter((x) => !x.isOriginal).map((x) => `${x.brand.toUpperCase()}|${normalizeCode(x.code)}`));
    const matches = [...byCode.values()].filter(
      (p) => p.position !== "kit" && p.refs.some((x) => !x.isOriginal && keys.has(`${x.brand.toUpperCase()}|${normalizeCode(x.code)}`)),
    );
    if (matches.length === 1) {
      matches[0].refs.push(...u.refs);
      u.kit.kitComponents!.push({ code: matches[0].code, role: "seguranca" });
      issues.push({ sheet: u.kit.sheet, row: u.row, level: "aviso", message: `Segurança do ${u.kit.code} sem código: identificado como ${matches[0].code} pelas equivalências` });
    } else {
      issues.push({ sheet: u.kit.sheet, row: u.row, level: "erro", message: `Segurança do ${u.kit.code} sem código e não identificado pelas equivalências: kit só com o primário` });
    }
  }

  const inferred = inferOriginalBrands([...byCode.values()]);
  for (const p of byCode.values()) {
    const missing = p.refs.filter((x) => x.isOriginal && x.brand === GENERIC_BRAND);
    if (missing.length) {
      issues.push({
        sheet: p.sheet,
        row: p.row,
        level: "aviso",
        message: `Número original sem a marca da montadora: "${missing.map((x) => x.code).join(" ")}"`,
      });
    }
  }

  // Remove equivalências repetidas no mesmo produto
  for (const p of byCode.values()) {
    const seen = new Set<string>();
    p.refs = p.refs.filter((x) => {
      const k = `${x.isOriginal}|${x.brand.toUpperCase()}|${normalizeCode(x.code)}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }

  const products = [...byCode.values()];
  const all = products.flatMap((p) => p.refs);
  return {
    products,
    skippedCodes,
    issues,
    stats: {
      rows,
      products: products.length,
      competitorRefs: all.filter((x) => !x.isOriginal).length,
      originalRefs: all.filter((x) => x.isOriginal).length,
      brands: new Set(all.filter((x) => !x.isOriginal).map((x) => x.brand)).size,
      originalBrandsInferred: inferred,
      originalsWithoutBrand: all.filter((x) => x.isOriginal && x.brand === GENERIC_BRAND).length,
      kits: products.filter((p) => p.kitComponents).length,
    },
  };
}
