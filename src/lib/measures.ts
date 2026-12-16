import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { productImages, productSpecs, products } from "@/db/schema";
import { POSITION_ORDER, type Position } from "@/lib/labels";

/**
 * Busca por medidas. Os campos vêm das especificações cadastradas: toda
 * especificação em mm vira um campo, e a rosca vira uma lista. Assim a página
 * acompanha as colunas da planilha de especificações sem mudar o código.
 */

export const THREAD_KEY = "rosca";

export type MeasureField = { key: string; label: string; count: number };
export type ThreadOption = { value: string; label: string; count: number };

type Row = {
  id: number;
  code: string;
  slug: string;
  position: Position | null;
  image: string | null;
  specs: { key: string; label: string; value: string; unit: string | null }[];
};

export function parseMeasure(v: string | null | undefined): number | null {
  if (!v) return null;
  const n = Number(v.trim().replace(/\s*mm$/i, "").replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Junta grafias diferentes da mesma rosca: "M16 x 1,5" = "M16X1.5". */
export function threadKey(v: string): string {
  return v.toUpperCase().replace(/ESPECIAL/g, "").replace(/\s+/g, "").replace(/,/g, ".").replace(/"+$/, "");
}

async function loadRows(): Promise<Row[]> {
  return db.execute<Row>(sql`
    select p.id, p.code, p.slug, p.position,
      (select i.hash from ${productImages} i where i.product_id = p.id and i.kind = 'foto' order by i.sort limit 1) as image,
      json_agg(json_build_object('key', s.key, 'label', s.label, 'value', s.value, 'unit', s.unit) order by s.sort) as specs
    from ${products} p join ${productSpecs} s on s.product_id = p.id
    group by p.id
  `) as unknown as Promise<Row[]>;
}

export async function measureOptions() {
  const rows = await loadRows();
  const fields = new Map<string, MeasureField>();
  const threads = new Map<string, ThreadOption>();
  const types = new Map<Position, number>();
  for (const r of rows) {
    let useful = false;
    for (const s of r.specs) {
      if (s.key === THREAD_KEY) {
        const k = threadKey(s.value);
        if (!k) continue;
        const t = threads.get(k) ?? { value: k, label: s.value.replace(/\s*especial\s*/i, " ").trim(), count: 0 };
        t.count++;
        threads.set(k, t);
        useful = true;
      } else if (s.unit === "mm" && parseMeasure(s.value) !== null) {
        const f = fields.get(s.key) ?? { key: s.key, label: s.label, count: 0 };
        f.count++;
        fields.set(s.key, f);
        useful = true;
      }
    }
    if (useful && r.position) types.set(r.position, (types.get(r.position) ?? 0) + 1);
  }
  return {
    fields: [...fields.values()].sort((a, b) => b.count - a.count),
    threads: [...threads.values()].sort((a, b) => a.label.localeCompare(b.label, "pt-BR", { numeric: true })),
    types: POSITION_ORDER.filter((p) => types.has(p)).map((p) => ({ position: p, count: types.get(p)! })),
  };
}

export type MeasureQuery = { position?: Position; values: Record<string, number>; thread?: string; tolerance: number };

export type MeasureHit = {
  code: string;
  slug: string;
  position: Position | null;
  image: string | null;
  measures: Record<string, number>;
  thread: string | null;
  /** Diferença (encontrado - buscado) em cada medida preenchida. */
  diffs: Record<string, number>;
  score: number;
  withinTolerance: boolean;
};

export async function searchByMeasures(q: MeasureQuery, limit = 60) {
  const keys = Object.keys(q.values);
  const hits: MeasureHit[] = [];
  for (const r of await loadRows()) {
    if (q.position && r.position !== q.position) continue;
    const measures: Record<string, number> = {};
    let thread: string | null = null;
    for (const s of r.specs) {
      if (s.key === THREAD_KEY) thread = s.value;
      else if (s.unit === "mm") {
        const n = parseMeasure(s.value);
        if (n !== null) measures[s.key] = n;
      }
    }
    if (q.thread && (!thread || threadKey(thread) !== q.thread)) continue;
    // Só compara filtros que têm todas as medidas preenchidas na busca
    if (keys.some((k) => measures[k] === undefined)) continue;
    const diffs: Record<string, number> = {};
    let score = 0;
    let within = true;
    for (const k of keys) {
      const d = Math.round((measures[k] - q.values[k]) * 10) / 10;
      diffs[k] = d;
      score += Math.abs(d);
      if (Math.abs(d) > q.tolerance) within = false;
    }
    hits.push({ code: r.code, slug: r.slug, position: r.position, image: r.image, measures, thread, diffs, score, withinTolerance: within });
  }
  hits.sort((a, b) => a.score - b.score || a.code.localeCompare(b.code, "pt-BR", { numeric: true }));
  const matches = hits.filter((h) => h.withinTolerance).slice(0, limit);
  // Nada dentro da margem: mostra os mais próximos, avisando
  const nearest = matches.length ? [] : hits.slice(0, 8);
  return { matches, nearest };
}
