/**
 * Leitura da planilha "catálogo completo" do site atual da Starfil.
 *
 * Formato observado em 15/12/2026: uma aba por segmento (AUTO, CAMINHÃO,
 * TRATOR, COLHEITADEIRA, ONIBUS), linha 1 com título, linha 2 com cabeçalho e
 * uma linha por veículo, com o código Starfil em cada coluna de posição.
 * Esta função é pura: recebe as células como texto e devolve o resultado e os
 * problemas encontrados, sem tocar no banco.
 */
import type { ImportIssue } from "@/db/schema";
import { canonicalStarfilCode, normalizeCode } from "@/lib/codes";
import type { Position, Segment } from "@/lib/labels";
import { canonicalManufacturer, isKnownManufacturer } from "./manufacturers";

export type SheetRows = { name: string; rows: string[][] };

export type LegacyVehicle = {
  sheet: string;
  row: number; // número da linha no Excel (1 = primeira)
  segment: Segment;
  manufacturer: string;
  model: string;
  engine: string | null;
  version: string | null;
  fuel: string | null;
  yearFrom: number | null;
  monthFrom: number | null;
  yearTo: number | null;
  monthTo: number | null;
  cabinFilterLocation: string | null;
  filters: { position: Position; code: string; oldCode?: string }[];
};

export type LegacyResult = {
  vehicles: LegacyVehicle[];
  issues: ImportIssue[];
  stats: { sheets: number; rows: number; vehicles: number; applications: number; codes: number };
};

type Field =
  | "manufacturer"
  | "model"
  | "engine"
  | "yearFrom"
  | "yearTo"
  | "version"
  | "fuel"
  | "cabinLoc"
  | "other"
  | Position;

/** Linhas de exemplo da planilha-modelo (montadora|modelo|motor), ignoradas se ficarem na planilha. */
const TEMPLATE_EXAMPLES = new Set([
  "VOLKSWAGEN|GOL|1.0 8V 76CV",
  "FIAT|LINEA|1.8 16V",
  "MERCEDES BENZ|AXOR 2533|OM 926 LA 286CV",
  "SCANIA|K113|DSC11-21 / DSC11-23",
  "MASSEY FERGUSON|MF4780|SCANIA D11",
  "JOHN DEERE|W650|6090HZ",
]);

function isTemplateExample(raw: string[], fromTemplate: boolean) {
  if (raw.some((c) => /\(exemplo\)/i.test(c))) return true;
  // Os exemplos usam veículos reais: só vale dentro da planilha-modelo
  return fromTemplate && TEMPLATE_EXAMPLES.has(raw.slice(0, 3).map((c) => c.trim().toUpperCase()).join("|"));
}

const SHEET_SEGMENTS: Record<string, Segment> = {
  AUTO: "auto",
  AUTOMOVEIS: "auto",
  LEVE: "auto",
  CAMINHAO: "caminhao",
  CAMINHOES: "caminhao",
  ONIBUS: "onibus",
  TRATOR: "trator",
  TRATORES: "trator",
  COLHEITADEIRA: "colheitadeira",
  COLHEITADEIRAS: "colheitadeira",
  MOTO: "moto",
  MOTOS: "moto",
  MOTOCICLETA: "moto",
  MOTOCICLETAS: "moto",
  INDUSTRIAL: "industrial",
};

const UNKNOWN_MANUFACTURER = "Não informada";

function plain(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Traduz o cabeçalho em campos. O primeiro COMBUSTÍVEL é o tipo de combustível; o segundo, o filtro. */
function mapHeader(header: string[]): (Field | null)[] {
  let seenFuel = false;
  return header.map((h) => {
    const p = plain(h);
    switch (p) {
      case "MONTADORA":
      case "MARCA":
        return "manufacturer";
      case "MODELO":
        return "model";
      case "MOTOR":
        return "engine";
      case "ANO DE":
      case "ANO INICIAL":
      case "DE":
        return "yearFrom";
      case "ATE":
      case "ANO ATE":
      case "ANO FINAL":
        return "yearTo";
      case "DESCRICAO":
      case "VERSAO":
        return "version";
      case "LOCAL AR CABINE":
        return "cabinLoc";
      case "AR CABINE":
      case "CABINE":
        return "ar_cabine";
      case "AR PRIMARIO":
      case "AR":
      case "PRIMARIO":
        return "ar_primario";
      case "AR SEGURANCA":
      case "SECUNDARIO":
      case "AR SECUNDARIO":
        return "ar_seguranca";
      case "LUBRIFICANTE":
      case "LUBRIFICANTE 1":
      case "LUBRIFICANTE 2":
      case "OLEO":
        return "lubrificante";
      case "OUTROS":
        return "other";
      case "COMBUSTIVEL2":
      case "FILTRO COMBUSTIVEL":
        return "combustivel";
      case "COMBUSTIVEL":
        if (!seenFuel) {
          seenFuel = true;
          return "fuel";
        }
        return "combustivel";
      case "DIRECAO":
      case "DIRECAO HIDRAULICA":
        return "direcao";
      case "KIT":
        return "kit";
      case "HIDRAULICO":
      case "FILTRO HIDRAULICO":
        return "hidraulico";
      case "SEPARADOR DE AGUA":
      case "SEPARADOR AGUA":
        return "separador_agua";
      case "SECADOR DO FREIO":
      case "SECADOR DE FREIO":
        return "secador_freio";
      case "SEPARADOR AR/OLEO":
      case "SEPARADOR AR OLEO":
        return "separador_ar_oleo";
      default:
        return null;
    }
  });
}

type YearValue = { year: number | null; month: number | null; openEnd?: boolean };

const EXCEL_EPOCH = Date.UTC(1899, 11, 30);

/**
 * Lê um ano da planilha. Aceita ano com 4 ou 2 dígitos, data do Excel
 * (número de série), "MM/AA", "77>" (de 1977 em diante) e vazio, "-" ou ">"
 * (sem ano). Devolve null quando o texto não é um ano.
 */
export function parseYear(raw: string): YearValue | null {
  const v = raw.trim();
  if (v === "" || v === "-" || v === ">" || v === "<" || v === "–") return { year: null, month: null };
  const twoDigits = (n: number) => (n <= 40 ? 2000 + n : 1900 + n);
  let m: RegExpMatchArray | null;
  if ((m = v.match(/^(\d{4})$/))) {
    const y = Number(m[1]);
    return y >= 1900 && y <= 2100 ? { year: y, month: null } : null;
  }
  if ((m = v.match(/^(\d{2})$/))) return { year: twoDigits(Number(m[1])), month: null };
  if ((m = v.match(/^(\d{5})(?:\.\d+)?$/))) {
    const serial = Number(m[1]);
    if (serial < 7000 || serial > 80000) return null;
    const d = new Date(EXCEL_EPOCH + serial * 86_400_000);
    return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 };
  }
  if ((m = v.match(/^(\d{2}|\d{4})\s*>$/))) {
    const n = Number(m[1]);
    return { year: m[1].length === 2 ? twoDigits(n) : n, month: null, openEnd: true };
  }
  if ((m = v.match(/^(\d{1,2})\s*\/\s*(\d{2}|\d{4})$/))) {
    const month = Number(m[1]);
    const n = Number(m[2]);
    if (month < 1 || month > 12) return null;
    return { year: m[2].length === 2 ? twoDigits(n) : n, month };
  }
  return null;
}

const CODE_RE = /^[A-Z]{1,5}[0-9][A-Z0-9/.\-]*$/i;

function splitCellCodes(cell: string): string[] {
  return cell
    .split(/\s*[,;+]\s*|\s+\/\s+|\s+(?:ou|e)\s+/i)
    // O "*" (e o "•" que às vezes vem junto) é marcação da Starfil, não faz parte do código
    .map((s) => s.replace(/[*•]/g, "").trim())
    .filter((s) => s && s !== "-");
}

function clean(v: string | undefined): string | null {
  const s = (v ?? "").replace(/\s+/g, " ").trim();
  return s === "" || s === "-" ? null : s;
}

/**
 * Planilha de uma aba só com nome genérico ("Planilha1"): a linha vem do nome
 * do arquivo, como nas planilhas da Starfil "Ônibus.xlsx", "Automóvel 1.xlsx"
 * e "Agrícola.xlsx". Na agrícola, a coluna DESCRIÇÃO diz se é trator ou colheitadeira.
 */
function segmentFromFileName(fileName: string): Segment | "agricola" | null {
  const p = plain(fileName.replace(/\.[a-z0-9]+$/i, "")).replace(/[^A-Z ]/g, " ");
  if (/\bAGRICOLA/.test(p)) return "agricola";
  if (/\bAUTOMOVE/.test(p)) return "auto";
  for (const w of p.split(/\s+/)) if (SHEET_SEGMENTS[w]) return SHEET_SEGMENTS[w];
  return null;
}

/** Coluna OUTROS: o tipo sai do próprio código (kit, cabine, primário...). */
export function positionFromCodePrefix(code: string): Position | null {
  const c = code.toUpperCase();
  if (/\/?KIT$/.test(c)) return "kit";
  if (/^(CAB|FAC)\d/.test(c)) return "ar_cabine";
  if (/^FSR\d/.test(c)) return "ar_seguranca";
  if (/^(FPA|FRP|FPL|FTL|FPE|AL)\d/.test(c)) return "ar_primario";
  if (/^(FLO|FLB|FLM|FL|PEL|PSL|PL)\d/.test(c)) return "lubrificante";
  if (/^(FCD|FBC|FC)\d/.test(c)) return "combustivel";
  if (/^FH\d/.test(c)) return "hidraulico";
  return null;
}

export function parseLegacyWorkbook(sheets: SheetRows[], opts: { fileName?: string } = {}): LegacyResult {
  const issues: ImportIssue[] = [];
  const vehicles: LegacyVehicle[] = [];
  let rowCount = 0;
  let sheetCount = 0;

  const fromTemplate = sheets.some((sh) => /planilha-modelo/i.test(sh.rows[0]?.[0] ?? ""));
  const fileSegment = opts.fileName ? segmentFromFileName(opts.fileName) : null;
  const dataSheets = sheets.filter((sh) => sh.rows.some((r) => r.some((c) => plain(c ?? "") === "MODELO")));
  for (const sheet of sheets) {
    const bySheet: Segment | undefined = SHEET_SEGMENTS[plain(sheet.name).replace(/[^A-Z]/g, "")];
    const sheetSegment = (bySheet ?? (fileSegment && dataSheets.length === 1 && dataSheets[0] === sheet ? fileSegment : undefined)) as Segment | "agricola" | undefined;
    if (!sheetSegment) {
      issues.push({ sheet: sheet.name, row: 0, level: "aviso", message: "Aba ignorada: nome não corresponde a um segmento conhecido" });
      continue;
    }
    const headerIdx = sheet.rows.findIndex((r, i) => i < 15 && r.some((c) => plain(c ?? "") === "MODELO"));
    if (headerIdx < 0) {
      issues.push({ sheet: sheet.name, row: 0, level: "erro", message: "Cabeçalho não encontrado (coluna MODELO)" });
      continue;
    }
    sheetCount++;
    const header = sheet.rows[headerIdx].map((c) => c ?? "");
    const fields = mapHeader(header);
    const hasManufacturer = fields.includes("manufacturer");
    // Algumas linhas de abas sem coluna MONTADORA trazem a montadora na primeira
    // coluna e não têm LOCAL AR CABINE (formato da aba COLHEITADEIRA).
    const shiftedFields: (Field | null)[] = hasManufacturer
      ? fields
      : ["manufacturer", ...fields.filter((f) => f !== "cabinLoc")];

    for (let i = headerIdx + 1; i < sheet.rows.length; i++) {
      const raw = sheet.rows[i].map((c) => (c ?? "").toString());
      if (raw.every((c) => c.trim() === "")) continue;
      rowCount++;
      const excelRow = i + 1;
      const useShift = !hasManufacturer && isKnownManufacturer(raw[0] ?? "");
      const layout = useShift ? shiftedFields : fields;
      const get = (f: Field) => {
        const idx = layout.indexOf(f);
        return idx < 0 ? "" : (raw[idx] ?? "");
      };

      if (isTemplateExample(raw, fromTemplate)) {
        issues.push({ sheet: sheet.name, row: excelRow, level: "aviso", message: "Linha de exemplo da planilha-modelo: ignorada" });
        rowCount--;
        continue;
      }
      const model = clean(get("model"));
      if (!model) {
        issues.push({ sheet: sheet.name, row: excelRow, level: "erro", message: "Linha sem modelo: ignorada" });
        continue;
      }
      let manufacturerRaw = clean(get("manufacturer"));
      if (!manufacturerRaw) {
        issues.push({ sheet: sheet.name, row: excelRow, level: "aviso", message: `Sem montadora: gravado em "${UNKNOWN_MANUFACTURER}"` });
        manufacturerRaw = UNKNOWN_MANUFACTURER;
      }

      const fromRaw = get("yearFrom");
      const toRaw = get("yearTo");
      let from = parseYear(fromRaw);
      let to = parseYear(toRaw);
      if (!from) {
        issues.push({ sheet: sheet.name, row: excelRow, level: "aviso", message: `Ano inicial inválido: "${fromRaw}"` });
        from = { year: null, month: null };
      }
      if (!to) {
        issues.push({ sheet: sheet.name, row: excelRow, level: "aviso", message: `Ano final inválido: "${toRaw}"` });
        to = { year: null, month: null };
      }
      if (from.openEnd) to = { year: null, month: null };
      for (const [label, rawV, val] of [["inicial", fromRaw, from], ["final", toRaw, to]] as const) {
        // Datas do Excel recentes costumam ser um "05/23" que o Excel converteu para o ano da digitação.
        if (/^\d{5}/.test(rawV.trim()) && val.year && val.year >= 2021) {
          issues.push({ sheet: sheet.name, row: excelRow, level: "aviso", message: `Ano ${label} veio como data do Excel (${String(val.month).padStart(2, "0")}/${val.year}): confira` });
        }
      }
      if (from.year && to.year && from.year > to.year) {
        issues.push({ sheet: sheet.name, row: excelRow, level: "aviso", message: `Ano inicial ${from.year} maior que o final ${to.year}: invertidos` });
        [from, to] = [to, from];
      }

      const filters: LegacyVehicle["filters"] = [];
      for (let c = 0; c < layout.length; c++) {
        const f = layout[c];
        if (!f || !(f === "other" || f in POSITION_FIELDS)) continue;
        for (const code of splitCellCodes(raw[c] ?? "")) {
          const position = f === "other" ? positionFromCodePrefix(code) : (f as Position);
          if (!position) {
            issues.push({ sheet: sheet.name, row: excelRow, level: "aviso", message: `Não deu para saber o tipo de "${code}" na coluna ${header[c] || c + 1}: ignorado` });
            continue;
          }
          if (!CODE_RE.test(code)) {
            issues.push({ sheet: sheet.name, row: excelRow, level: "aviso", message: `Código suspeito "${code}" na coluna ${header[c] || c + 1}: ignorado` });
            continue;
          }
          const canon = canonicalStarfilCode(code);
          filters.push(canon.oldCode ? { position, code: canon.code, oldCode: canon.oldCode } : { position, code });
        }
      }
      if (filters.length === 0) {
        issues.push({ sheet: sheet.name, row: excelRow, level: "aviso", message: "Linha sem nenhum código de filtro" });
      }

      const fuel = clean(get("fuel"));
      let version = clean(get("version"));
      let segment: Segment;
      if (sheetSegment === "agricola") {
        // "Trator", "Colheitadeira", "Trator - T9000 SERIES": a categoria sai da descrição
        segment = /colheit/i.test(version ?? "") ? "colheitadeira" : "trator";
        version = clean((version ?? "").replace(/^(trator(es)?|colheitadeiras?)\b\s*-?\s*/i, ""));
      } else segment = sheetSegment;
      vehicles.push({
        sheet: sheet.name,
        row: excelRow,
        segment,
        manufacturer: canonicalManufacturer(manufacturerRaw),
        model,
        engine: clean(get("engine")),
        version,
        fuel,
        yearFrom: from.year,
        monthFrom: from.month,
        yearTo: to.year,
        monthTo: to.month,
        cabinFilterLocation: clean(get("cabinLoc")),
        filters,
      });
    }
  }

  const codes = new Set(vehicles.flatMap((v) => v.filters.map((f) => normalizeCode(f.code))));
  return {
    vehicles,
    issues,
    stats: {
      sheets: sheetCount,
      rows: rowCount,
      vehicles: vehicles.length,
      applications: vehicles.reduce((n, v) => n + v.filters.length, 0),
      codes: codes.size,
    },
  };
}

const POSITION_FIELDS: Record<Position, true> = {
  ar_cabine: true,
  ar_primario: true,
  ar_seguranca: true,
  lubrificante: true,
  combustivel: true,
  direcao: true,
  kit: true,
  hidraulico: true,
  separador_agua: true,
  secador_freio: true,
  separador_ar_oleo: true,
};
