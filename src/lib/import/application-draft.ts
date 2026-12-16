/**
 * Rascunho de aplicações a partir do texto livre da base ABC
 * ("CITROEN C3 1.2, C4 1.6 16V TURBO, 2008 1.6 16V 122CV E 208 1.2 12V").
 * É só um ponto de partida para a Starfil revisar: separa os veículos,
 * tenta achar montadora, modelo, motor, combustível e anos, e marca o que
 * precisa de conferência. Nada aqui vai para o site sem passar pela importação.
 */
import type { Position } from "@/lib/labels";
import { splitManufacturerPrefix } from "./manufacturers";

export type DraftSheet = "AUTO" | "MOTO" | "CAMINHÃO" | "ONIBUS" | "TRATOR" | "COLHEITADEIRA" | "OUTROS";

export type DraftRow = {
  sheet: DraftSheet;
  manufacturer: string;
  model: string;
  engine: string;
  yearFrom: string;
  yearTo: string;
  fuel: string;
  code: string;
  position: Position | null;
  check: string[];
  source: string;
};

export type DraftInput = { code: string; line: string | null; position: Position | null; summary: string | null };

function plain(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase();
}

const FARM = new Set(["John Deere", "Massey Ferguson", "Valtra", "Valmet", "New Holland", "Case", "Landini", "Yanmar", "Stara", "Jacto", "Claas", "Lamborghini", "Kubota", "Deutz", "AGCO", "CBT"]);
const MACHINE_RE = /CARREGADEIRA|ESCAVADEIRA|RETRO|GERADOR|EMPILHADEIRA|GUINDASTE|MOTONIVELADORA|COMPRESSOR|TRATOR DE ESTEIRA|LAGARTA|ROLO COMPACTADOR|\bGRUPO GERADOR/;
const MACHINE_BRANDS = new Set(["Caterpillar", "Liugong", "XCMG", "Komatsu", "JCB", "Sany", "SDLG", "Doosan", "Bobcat", "Michigan", "Terex", "Lovol", "Liebherr", "Hyster", "Clark", "Ingersoll Rand"]);

/** Aba de uma linha: tratores e máquinas saem da aba CAMINHÃO pela montadora ou pelo texto. */
function rowSheet(productSheet: DraftSheet, manufacturer: string, piece: string): DraftSheet {
  if (productSheet !== "CAMINHÃO") return productSheet;
  if (MACHINE_RE.test(plain(piece)) || MACHINE_BRANDS.has(manufacturer)) return "OUTROS";
  if (FARM.has(manufacturer)) return "TRATOR";
  return productSheet;
}

/** Aba provável: a linha da ABC diz leve/pesada; palavras do texto apontam ônibus, trator etc. */
export function guessSheet(line: string | null, text: string): DraftSheet {
  const t = plain(text);
  const l = plain(line ?? "");
  if (/COLHEITADEIRA|COLHEDORA|COLHEDEIRA/.test(t)) return "COLHEITADEIRA";
  if (/\bTRATOR|\bTRATORES\b/.test(t)) return "TRATOR";
  if (/\bONIBUS\b|\bMICRO-?ONIBUS\b|\bVOLARE\b|\bMARCOPOLO\b/.test(t)) return "ONIBUS";
  if (l.startsWith("MOTO")) return "MOTO";
  if (l.startsWith("LEVE")) return "AUTO";
  if (l.startsWith("PESADA")) return "CAMINHÃO";
  return "OUTROS";
}

const FUEL_RE = /\b(FLEX|GASOLINA|DIESEL|ETANOL|ALCOOL|GNV|HIBRIDO|ELETRICO|PHEV)\b/;
const YEAR = String.raw`(?:(\d{1,2})\/)?((?:19|20)\d{2})`;
const RANGE_RE = new RegExp(String.raw`${YEAR}\s*(?:>|-|\s|A|À|Á|ATE|ATÉ)\s*${YEAR}\s*$`, "i");
const OPEN_RE = new RegExp(String.raw`(?:A PARTIR DE\s*)?${YEAR}\s*>\s*$|A PARTIR DE\s*${YEAR}\s*$`, "i");
const OPEN2_RE = /\b(\d{2})\s*>\s*$/;
const SINGLE_RE = new RegExp(String.raw`\b${YEAR}\s*$`);

function fmt(month: string | undefined, year: string) {
  return month ? `${month.padStart(2, "0")}/${year}` : year;
}

/** Tira os anos do fim do trecho: "1993>2000", "2005>", "06>", "05/2006 2009", "2017". */
export function extractYears(text: string): { rest: string; from: string; to: string } {
  const t = text.trim();
  let m = RANGE_RE.exec(t);
  if (m) return { rest: t.slice(0, m.index).trim(), from: fmt(m[1], m[2]), to: fmt(m[3], m[4]) };
  m = OPEN_RE.exec(t);
  if (m) return { rest: t.slice(0, m.index).trim(), from: m[2] ? fmt(m[1], m[2]) : fmt(m[3], m[4]), to: ">" };
  m = OPEN2_RE.exec(t);
  if (m) {
    const yy = Number(m[1]);
    return { rest: t.slice(0, m.index).trim(), from: String(yy > 40 ? 1900 + yy : 2000 + yy), to: ">" };
  }
  m = SINGLE_RE.exec(t);
  if (m && Number(m[2]) >= 1960 && Number(m[2]) <= new Date().getFullYear() + 1) {
    return { rest: t.slice(0, m.index).trim(), from: fmt(m[1], m[2]), to: "" };
  }
  return { rest: t, from: "", to: "" };
}

/** O motor começa na cilindrada (1.6, 2,0) ou num código de motor (OM 926, MWM, DC13, V6). */
const ENGINE_START = /^(\d[.,]\d\w*|OM\s?\d*\w*|MWM|CUMMINS|ISB\w*|ISC\w*|ISL\w*|DC\d+\w*|DSC\d*\w*|D\d{2}\w*|V\d+|MOTOR|TDI|TDCI|CDI|THP|TURBO)$/i;

function splitModelEngine(text: string): { model: string; engine: string } {
  const words = text.split(/\s+/).filter(Boolean);
  const i = words.findIndex((w, idx) => idx > 0 && ENGINE_START.test(w));
  if (i < 0) {
    // "2008 1.6": modelo numérico seguido de cilindrada
    const j = words.findIndex((w) => /^\d[.,]\d/.test(w));
    if (j === 0) return { model: "", engine: words.join(" ") };
    return { model: words.join(" "), engine: "" };
  }
  return { model: words.slice(0, i).join(" "), engine: words.slice(i).join(" ").replace(/^MOTOR\s+/i, "") };
}

/** Separa o texto em trechos de um veículo cada. */
export function splitPieces(summary: string): string[] {
  return summary
    .replace(/(\d{2,4}\s*>)\s+(?=[A-Za-zÀ-ú])/g, "$1, ") // "Edge 3.5 2010> Fusion 2.5" = dois veículos
    .replace(/\bJ\.\s?I\.\s?CASE\b/gi, "CASE")
    .replace(/\bM\.\s+BENZ\b/gi, "M.BENZ")
    .replace(/\s*\([^)]*\)/g, (p) => (/\d{4,}/.test(p) ? "" : p)) // números originais entre parênteses
    .split(/\s*[,;]\s*|\s+E\s+|\.\s+(?=[A-Za-zÀ-ú])|\s*\.\s*$/)
    .map((p) => p.trim().replace(/^[.\-–]+|[.\-–]+$/g, "").trim())
    .filter((p) => /[A-Za-z0-9]/.test(p));
}

const GENERIC_RE = /^(FILTRO|UNIVERSAL|USO GERAL|APLICA[CÇ][AÃ]O)/i;

export function draftApplications(items: DraftInput[]): DraftRow[] {
  const rows: DraftRow[] = [];
  for (const item of items) {
    const summary = (item.summary ?? "").trim();
    const sheet = guessSheet(item.line, summary);
    const base = { sheet, code: item.code, position: item.position, source: summary };
    if (!summary) {
      rows.push({ ...base, manufacturer: "", model: "", engine: "", yearFrom: "", yearTo: "", fuel: "", check: ["Sem texto de aplicação na ABC"] });
      continue;
    }
    let manufacturer = "";
    let lastModel = "";
    for (let piece of splitPieces(summary)) {
      const check: string[] = [];
      if (GENERIC_RE.test(piece)) continue;
      piece = piece.replace(/^(CAMINH[AÃ]O|[OÔ]NIBUS|TRATOR(ES)?|COLHEITADEIRA)\s+/i, "");
      // "Marca : modelo" ou "MARCA:MODELO"
      const colon = /^([^:]{2,25}?)\s*:\s*(.+)$/.exec(piece);
      if (colon) {
        const known = splitManufacturerPrefix(colon[1]);
        manufacturer = known ? known.manufacturer : colon[1].trim();
        piece = colon[2];
      } else {
        const known = splitManufacturerPrefix(piece);
        if (known && known.rest) {
          manufacturer = known.manufacturer;
          piece = known.rest;
        }
      }
      // Combustível só quando o trecho cita um só ("Álcool / Gasolina" fica para a Starfil)
      const fuels = [...new Set([...plain(piece).matchAll(new RegExp(FUEL_RE.source, "g"))].map((x) => x[1]))];
      const fuel = fuels.length === 1 ? (fuels[0] === "ALCOOL" ? "Etanol" : fuels[0].charAt(0) + fuels[0].slice(1).toLowerCase()) : "";
      const years = extractYears(piece);
      const split = splitModelEngine(years.rest);
      let model = split.model;
      const engine = split.engine;
      if (!model) {
        model = lastModel;
        if (model) check.push("Modelo repetido do trecho anterior");
      }
      if (!model) {
        check.push("Modelo não identificado");
        model = years.rest;
      }
      lastModel = model;
      if (!manufacturer) check.push("Montadora não identificada");
      if (!years.from) check.push("Sem ano");
      if (!item.position) check.push("Tipo de filtro não identificado: confira a coluna");
      const sheetForRow = rowSheet(sheet, manufacturer, piece);
      if (sheetForRow === "OUTROS") check.push("Máquina/industrial: o site ainda não tem segmento para isso");
      rows.push({ ...base, sheet: sheetForRow, manufacturer, model, engine, yearFrom: years.from, yearTo: years.to, fuel, check });
    }
    if (!rows.some((r) => r.code === item.code)) {
      rows.push({ ...base, manufacturer: "", model: "", engine: "", yearFrom: "", yearTo: "", fuel: "", check: ["Texto genérico: preencher à mão"] });
    }
  }
  return rows;
}
