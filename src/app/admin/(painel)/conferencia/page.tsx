import { sql } from "drizzle-orm";
import { db } from "@/db";
import { SEGMENTS, type Segment } from "@/lib/labels";

export const dynamic = "force-dynamic";

const MODE_LABEL: Record<string, string> = {
  update: "Sobrescrever: Sim",
  add: "Sobrescrever: Não",
  merge: "Sobrescrever: Sim (por filtro)",
  replace: "Catálogo inteiro",
  upsert: "—",
};

/** Mesma regra de comparação do importador: só letras e números. */
const norm = (col: string) => sql.raw(`upper(regexp_replace(coalesce(${col}, ''), '[^A-Za-z0-9]', '', 'g'))`);

/**
 * Só leitura: confere se as importações entraram sem duplicar veículos nem
 * filtros. Serve para checar a homologação depois de subir planilhas.
 */
export default async function ConferenciaPage() {
  const [totals] = await db.execute<{ vehicles: number; applications: number; products: number; empty: number }>(sql`
    select (select count(*)::int from vehicles) as vehicles,
           (select count(*)::int from applications) as applications,
           (select count(*)::int from products) as products,
           (select count(*)::int from vehicles v where not exists (select 1 from applications a where a.vehicle_id = v.id)) as empty
  `);
  const bySegment = await db.execute<{ segment: Segment; n: number }>(sql`select segment, count(*)::int as n from vehicles group by 1 order by 2 desc`);
  // Veículos repetidos: mesma linha, montadora, modelo, motor, versão, combustível e anos
  const [dupExact] = await db.execute<{ groups: number; extra: number }>(sql`
    select count(*)::int as groups, coalesce(sum(n - 1), 0)::int as extra from (
      select count(*) as n from vehicles
      group by segment, manufacturer_id, model_slug, lower(coalesce(engine,'')), lower(coalesce(version,'')), lower(coalesce(fuel,'')),
               year_from, month_from, year_to, month_to, lower(coalesce(cabin_filter_location,''))
      having count(*) > 1) g
  `);
  // Mesmo veículo com outra grafia (espaços/pontuação) e a mesma versão
  const [dupLoose] = await db.execute<{ groups: number; extra: number }>(sql`
    select count(*)::int as groups, coalesce(sum(n - 1), 0)::int as extra from (
      select count(*) as n from vehicles
      group by manufacturer_id, ${norm("model")}, ${norm("engine")}, year_from, ${norm("version")}
      having count(*) > 1) g
  `);
  const looseExamples = await db.execute<{ mfr: string; model: string; engine: string | null; year: number | null; version: string | null; n: number; segments: string }>(sql`
    select m.name as mfr, min(v.model) as model, min(v.engine) as engine, v.year_from as year, min(v.version) as version, count(*)::int as n,
           string_agg(distinct v.segment::text, ', ') as segments
    from vehicles v join manufacturers m on m.id = v.manufacturer_id
    group by m.name, v.manufacturer_id, ${norm("v.model")}, ${norm("v.engine")}, v.year_from, ${norm("v.version")}
    having count(*) > 1
    order by count(*) desc, m.name limit 15
  `);
  const [dupApps] = await db.execute<{ n: number }>(sql`
    select count(*)::int as n from (select vehicle_id, product_id from applications group by 1, 2 having count(*) > 1) g
  `);
  const recent = await db.execute<{ id: number; file: string; kind: string; mode: string; at: Date; created: number; stats: Record<string, number> }>(sql`
    select i.id, i.file_name as file, i.kind, i.mode, i.created_at as at, i.stats,
           (select count(*)::int from vehicles v where v.import_id = i.id) as created
    from imports i where i.undone_at is null order by i.created_at desc limit 12
  `);

  const box = "rounded-xl border border-line p-4";
  const ok = (n: number) => (n === 0 ? "text-[#2f7d32]" : "text-brand");
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Conferência do catálogo</h1>
        <p className="text-muted">Só leitura: mostra se as importações entraram sem duplicar veículos nem filtros.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className={box}><div className="text-sm text-muted">Veículos</div><div className="font-display text-2xl font-bold">{totals.vehicles.toLocaleString("pt-BR")}</div></div>
        <div className={box}><div className="text-sm text-muted">Aplicações</div><div className="font-display text-2xl font-bold">{totals.applications.toLocaleString("pt-BR")}</div></div>
        <div className={box}><div className="text-sm text-muted">Filtros</div><div className="font-display text-2xl font-bold">{totals.products.toLocaleString("pt-BR")}</div></div>
        <div className={box}><div className="text-sm text-muted">Veículos sem nenhum filtro</div><div className="font-display text-2xl font-bold">{totals.empty.toLocaleString("pt-BR")}</div></div>
      </div>

      <section className="flex flex-col gap-2">
        <h2 className="font-display text-lg font-bold">Duplicações</h2>
        <ul className="zebra divide-y divide-line rounded-xl border border-line text-[15px]">
          <li className="flex justify-between gap-4 px-4 py-3">
            <span>Veículos idênticos repetidos</span>
            <b className={ok(dupExact.extra)}>{dupExact.extra === 0 ? "nenhum" : `${dupExact.extra} a mais em ${dupExact.groups} grupos`}</b>
          </li>
          <li className="flex justify-between gap-4 px-4 py-3">
            <span>Mesmo veículo com outra grafia (montadora, modelo, motor, ano e versão iguais sem espaços e pontuação)</span>
            <b className={ok(dupLoose.extra)}>{dupLoose.extra === 0 ? "nenhum" : `${dupLoose.extra} a mais em ${dupLoose.groups} grupos`}</b>
          </li>
          <li className="flex justify-between gap-4 px-4 py-3">
            <span>Mesmo filtro duas vezes no mesmo veículo</span>
            <b className={ok(dupApps.n)}>{dupApps.n === 0 ? "nenhum" : dupApps.n}</b>
          </li>
        </ul>
        {looseExamples.length > 0 && (
          <details className="rounded-xl border border-line p-4 text-sm">
            <summary className="cursor-pointer font-semibold">Exemplos de mesmo veículo com outra grafia</summary>
            <ul className="mt-2 flex flex-col gap-1">
              {looseExamples.map((e, i) => (
                <li key={i}>
                  {e.mfr} {e.model} {e.engine ?? ""} {e.year ?? ""} {e.version ? `(${e.version})` : ""}: {e.n}× ({e.segments})
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="font-display text-lg font-bold">Veículos por linha</h2>
        <ul className="zebra divide-y divide-line rounded-xl border border-line text-[15px]">
          {bySegment.map((s) => (
            <li key={s.segment} className="flex justify-between px-4 py-2">
              <span>{SEGMENTS[s.segment] ?? s.segment}</span>
              <b>{s.n.toLocaleString("pt-BR")}</b>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="font-display text-lg font-bold">Últimas importações</h2>
        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full text-left text-[15px]">
            <thead className="bg-paper text-sm text-muted">
              <tr>
                <th className="px-4 py-2">Quando</th>
                <th className="px-4 py-2">Arquivo</th>
                <th className="px-4 py-2">Escolha</th>
                <th className="px-4 py-2">Na planilha</th>
                <th className="px-4 py-2">Veículos criados</th>
              </tr>
            </thead>
            <tbody className="zebra">
              {recent.map((r) => (
                <tr key={r.id} className="border-t border-line">
                  <td className="whitespace-nowrap px-4 py-2">{new Date(r.at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })}</td>
                  <td className="px-4 py-2">{r.file}</td>
                  <td className="px-4 py-2">{r.kind === "legado" ? (MODE_LABEL[r.mode] ?? r.mode) : r.kind}</td>
                  <td className="px-4 py-2 text-muted">{r.kind === "legado" ? `${r.stats.vehicles ?? 0} veículos, ${r.stats.applications ?? 0} aplicações` : "—"}</td>
                  <td className="px-4 py-2">{r.kind === "legado" ? r.created : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
