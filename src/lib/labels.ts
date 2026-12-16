export const SEGMENTS = {
  auto: "Automóveis",
  caminhao: "Caminhões",
  onibus: "Ônibus",
  trator: "Tratores",
  colheitadeira: "Colheitadeiras",
  industrial: "Industrial e construção",
} as const;

export type Segment = keyof typeof SEGMENTS;

export const POSITIONS = {
  ar_primario: "Filtro de ar",
  ar_seguranca: "Filtro de ar de segurança",
  ar_cabine: "Filtro de cabine",
  lubrificante: "Filtro de óleo",
  combustivel: "Filtro de combustível",
  direcao: "Filtro da direção hidráulica",
  hidraulico: "Filtro hidráulico",
  separador_agua: "Filtro separador de água",
  secador_freio: "Filtro secador do freio",
  separador_ar_oleo: "Filtro separador ar/óleo",
  kit: "Kit",
} as const;

export type Position = keyof typeof POSITIONS;

/** Nome curto do tipo, para listas compactas. */
export const SHORT_POSITIONS: Record<Position, string> = {
  ar_primario: "Ar",
  ar_seguranca: "Ar segurança",
  ar_cabine: "Cabine",
  lubrificante: "Óleo",
  combustivel: "Combustível",
  direcao: "Direção",
  hidraulico: "Hidráulico",
  separador_agua: "Separador de água",
  secador_freio: "Secador do freio",
  separador_ar_oleo: "Separador ar/óleo",
  kit: "Kit",
};

/** Ordem de exibição das posições num veículo. */
export const POSITION_ORDER: Position[] = [
  "ar_primario",
  "ar_seguranca",
  "ar_cabine",
  "lubrificante",
  "combustivel",
  "direcao",
  "hidraulico",
  "separador_agua",
  "secador_freio",
  "separador_ar_oleo",
  "kit",
];

export const STATUS_LABELS = {
  ativo: "Em linha",
  lancamento: "Lançamento",
  fora_de_linha: "Fora de linha",
  em_desenvolvimento: "Em desenvolvimento",
} as const;

export function isSegment(v: unknown): v is Segment {
  return typeof v === "string" && v in SEGMENTS;
}

export function isPosition(v: unknown): v is Position {
  return typeof v === "string" && v in POSITIONS;
}

export function formatYearRange(
  yearFrom: number | null,
  monthFrom: number | null,
  yearTo: number | null,
  monthTo: number | null,
): string {
  const fmt = (y: number | null, m: number | null) =>
    y == null ? "" : m ? `${String(m).padStart(2, "0")}/${y}` : String(y);
  const a = fmt(yearFrom, monthFrom);
  const b = fmt(yearTo, monthTo);
  if (!a && !b) return "–";
  if (a && !b) return `${a} em diante`;
  if (!a && b) return `até ${b}`;
  if (a === b) return a;
  return `${a} a ${b}`;
}

/** Slug de URL de cada posição (/catalogo/oleo). */
export const POSITION_SLUGS: Record<Position, string> = {
  ar_primario: "ar",
  ar_seguranca: "ar-seguranca",
  ar_cabine: "cabine",
  lubrificante: "oleo",
  combustivel: "combustivel",
  direcao: "direcao-hidraulica",
  hidraulico: "hidraulico",
  separador_agua: "separador-de-agua",
  secador_freio: "secador-do-freio",
  separador_ar_oleo: "separador-ar-oleo",
  kit: "kit",
};

export function positionFromSlug(slug: string): Position | null {
  const hit = (Object.entries(POSITION_SLUGS) as [Position, string][]).find(([, s]) => s === slug);
  return hit ? hit[0] : null;
}
