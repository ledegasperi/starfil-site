import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { applications, crossReferences, manufacturerAliases, manufacturers, vehicles } from "@/db/schema";
import { searchApplicationText, searchCode, textTokens } from "@/lib/catalog";
import { normalizeCode, OLD_CODE_BRAND, slugify } from "@/lib/codes";
import { POSITIONS, SEGMENTS, type Segment } from "@/lib/labels";

export type Suggestion = { group: "Filtros" | "Montadoras" | "Veículos" | "Marcas" | "Aplicações"; label: string; detail?: string; href: string };

/**
 * Sugestões da caixa de busca enquanto a pessoa digita: códigos (Starfil e
 * concorrentes), montadoras, modelos de veículo, marcas concorrentes e, para
 * os filtros sem veículo cadastrado, o texto de aplicação da base ABC.
 */
export async function suggest(input: string): Promise<Suggestion[]> {
  const q = input.trim();
  if (q.length < 2) return [];
  const tokens = textTokens(q);
  const hasLetters = tokens.some((t) => /[a-z]/.test(t));
  // Palavra começando com o que foi digitado: "scan" acha Scania, "cg 1" acha "CG 150".
  const allPrefix = (expr: ReturnType<typeof sql>) =>
    sql.join(tokens.map((t) => sql`${expr} ~ ${"\\m" + t}`), sql` and `);

  const [codes, mfrs, models, brands] = await Promise.all([
    searchCode(q, 8),
    hasLetters
      ? db.execute<{ name: string; slug: string; segment: Segment }>(sql`
          select m.name, m.slug,
            (select v.segment from ${vehicles} v where v.manufacturer_id = m.id
              group by v.segment order by count(*) desc limit 1) as segment
          from ${manufacturers} m
          where (${allPrefix(sql`unaccent(lower(m.name))`)}
             or exists (select 1 from ${manufacturerAliases} a where a.manufacturer_id = m.id and ${allPrefix(sql`unaccent(lower(a.alias))`)}))
            and exists (select 1 from ${vehicles} v where v.manufacturer_id = m.id)
          order by m.name limit 4`)
      : Promise.resolve([]),
    tokens.length
      ? db.execute<{ segment: Segment; mname: string; mslug: string; model: string; model_slug: string; n: number }>(sql`
          select v.segment, m.name as mname, m.slug as mslug, min(v.model) as model, v.model_slug, count(distinct a.product_id)::int as n
          from ${vehicles} v
          join ${manufacturers} m on m.id = v.manufacturer_id
          join ${applications} a on a.vehicle_id = v.id
          where ${allPrefix(sql`unaccent(lower(m.name || ' ' || v.model || ' ' || coalesce(v.engine, '')))`)}
          group by v.segment, m.name, m.slug, v.model_slug
          order by (${allPrefix(sql`unaccent(lower(m.name || ' ' || min(v.model)))`)}) desc, count(*) desc, min(v.model) limit 6`)
      : Promise.resolve([]),
    hasLetters
      ? db.execute<{ brand: string; n: number }>(sql`
          select brand, count(*)::int as n from ${crossReferences}
          where not is_original and brand <> ${OLD_CODE_BRAND} and ${allPrefix(sql`unaccent(lower(brand))`)}
          group by brand order by count(*) desc limit 3`)
      : Promise.resolve([]),
  ]);

  const out: Suggestion[] = [];
  // Código só entra quando o texto parece código: tem número e não tem espaço
  // ("c3 1" é veículo), ou é o começo de um código ("FPA", "WR3").
  const qNorm = normalizeCode(q);
  const codeLike = /\d/.test(q) && !/\s/.test(q);
  const codeHits = codes.filter(
    (h) => h.exact || (h.partial && !/\s/.test(q) && (codeLike || normalizeCode(h.matchedCode).startsWith(qNorm))),
  );
  const words = hasLetters && !codeLike;
  const codeOut: Suggestion[] = [];
  for (const c of codeHits.slice(0, 6)) {
    codeOut.push({
      group: "Filtros",
      label: c.code,
      detail: [c.position ? POSITIONS[c.position] : null, c.matchedBrand ? `equivale a ${c.matchedBrand} ${c.matchedCode}` : null]
        .filter(Boolean)
        .join(" · "),
      href: `/produto/${c.slug}`,
    });
  }
  if (!words) out.push(...codeOut);
  for (const m of mfrs) {
    out.push({
      group: "Montadoras",
      label: m.name,
      detail: m.segment ? SEGMENTS[m.segment] : undefined,
      href: `/veiculos?segmento=${m.segment ?? "auto"}&montadora=${m.slug}`,
    });
  }
  for (const v of models) {
    out.push({
      group: "Veículos",
      label: `${v.mname} ${v.model}`,
      detail: `${SEGMENTS[v.segment]} · ${v.n} filtro${v.n === 1 ? "" : "s"}`,
      href: `/veiculos?segmento=${v.segment}&montadora=${v.mslug}&modelo=${v.model_slug}`,
    });
  }
  for (const b of brands) {
    out.push({ group: "Marcas", label: `Equivalências ${b.brand}`, detail: `${b.n} código${b.n === 1 ? "" : "s"}`, href: `/equivalencias/${slugify(b.brand)}` });
  }
  if (words) out.push(...codeOut);
  // Filtros que só têm o texto de aplicação (ainda sem veículo cadastrado)
  if (hasLetters && out.length < 8) {
    const seen = new Set(out.map((o) => o.href));
    for (const t of await searchApplicationText(q, 5)) {
      const href = `/produto/${t.slug}`;
      if (seen.has(href) || !t.summary) continue;
      out.push({ group: "Aplicações", label: t.code, detail: t.summary.slice(0, 90), href });
    }
  }
  return out;
}
