import { sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { requireUser } from "@/lib/auth";
import { cleanupPreview, runCleanup } from "@/lib/cleanup";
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
async function limpar(formData: FormData) {
  "use server";
  const user = await requireUser();
  if (formData.get("confirmo") !== "sim") redirect("/admin/conferencia?erro=confirmar");
  const r = await runCleanup(user.id);
  revalidatePath("/", "layout");
  redirect(`/admin/conferencia?limpo=${r.merged}-${r.empty}-${r.moved}`);
}

const yr = (a: number | null, b: number | null) => (a ? `${a}–${b ?? ">"}` : "sem ano");

export default async function ConferenciaPage({ searchParams }: PageProps<"/admin/conferencia">) {
  const sp = await searchParams;
  const limpo = typeof sp.limpo === "string" ? sp.limpo.split("-").map(Number) : null;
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

  const preview = await cleanupPreview();
  const crossSegment = dupLoose.extra - preview.merged - preview.differentEnd;
  const box = "rounded-xl border border-line p-4";
  const ok = (n: number) => (n === 0 ? "text-[#2f7d32]" : "text-brand");
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Conferência do catálogo</h1>
        <p className="text-muted">Mostra se as importações entraram sem duplicar veículos nem filtros. A limpeza, no fim da página, só roda quando você confirma.</p>
      </div>
      {limpo && (
        <p role="status" className="rounded-lg bg-green-50 px-3 py-2 text-green-900">
          Limpeza feita: {limpo[0]} veículos repetidos juntados ({limpo[2]} filtros passaram para o veículo que ficou) e {limpo[1]} veículos sem filtro removidos.
        </p>
      )}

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

      <section className="flex flex-col gap-3 rounded-xl border border-line p-5">
        <h2 className="font-display text-lg font-bold">Limpeza</h2>
        {preview.merged + preview.empty.length === 0 ? (
          <p className="text-muted">Nada a limpar.</p>
        ) : (
          <>
            <ul className="list-disc pl-5 text-[15px]">
              <li>
                <b>Juntar {preview.merged} veículos repetidos</b> em {preview.groups.length} grupos: fica o que tem mais filtros, os filtros dos outros passam
                para ele e os campos vazios dele são completados (o ano final vazio continua “até hoje”).
              </li>
              <li>
                <b>Remover {preview.empty.length} veículos sem nenhum filtro.</b>
              </li>
              {preview.differentEnd > 0 && (
                <li className="text-muted">
                  {preview.differentEnd} parecidos com o mesmo ano inicial e outro ano final ficam separados: podem ser gerações diferentes, com filtros
                  diferentes.
                </li>
              )}
              {crossSegment > 0 && (
                <li className="text-muted">
                  {crossSegment} parecidos em linhas diferentes (ex.: caminhão e industrial) ficam como estão: podem estar certos nas duas.
                </li>
              )}
            </ul>
            <details className="rounded-lg border border-line p-3 text-sm">
              <summary className="cursor-pointer font-semibold">Ver o que será juntado ({preview.groups.length} grupos)</summary>
              <ul className="zebra mt-2 divide-y divide-line">
                {preview.groups.map((g) => (
                  <li key={g[0].id} className="flex flex-col gap-0.5 px-2 py-2">
                    {g.map((v, i) => (
                      <span key={v.id} className={i === 0 ? "font-semibold" : "text-muted"}>
                        {i === 0 ? "Fica: " : "Junta: "}
                        {v.manufacturer} {v.model} {v.engine ?? ""} {v.version ? `(${v.version})` : ""} · {yr(v.yearFrom, v.yearTo)}
                        {v.fuel ? ` · ${v.fuel}` : ""} · {v.codes ?? "sem filtro"}
                      </span>
                    ))}
                  </li>
                ))}
              </ul>
            </details>
            {preview.empty.length > 0 && (
              <details className="rounded-lg border border-line p-3 text-sm">
                <summary className="cursor-pointer font-semibold">Ver os {preview.empty.length} veículos sem filtro</summary>
                <ul className="mt-2 flex flex-col gap-1">
                  {preview.empty.map((v) => (
                    <li key={v.id}>
                      {SEGMENTS[v.segment]}: {v.manufacturer} {v.model} {v.engine ?? ""} · {yr(v.yearFrom, v.yearTo)}
                    </li>
                  ))}
                </ul>
              </details>
            )}
            <p className="text-sm text-muted">
              Não dá para desfazer. Se quiser uma cópia antes, baixe a{" "}
              <a href="/admin/exportar" className="font-semibold text-brand-dark underline">exportação completa</a>.
            </p>
            {sp.erro === "confirmar" && <p className="text-sm text-brand-dark">Marque a confirmação para fazer a limpeza.</p>}
            <form action={limpar} className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-[15px]">
                <input type="checkbox" name="confirmo" value="sim" required /> Conferi a lista e quero fazer a limpeza
              </label>
              <button type="submit" className="h-11 rounded-lg bg-brand px-5 font-semibold text-white hover:bg-brand-dark">
                Juntar e remover
              </button>
            </form>
          </>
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
                  <td className="px-4 py-2">{r.kind === "legado" ? (MODE_LABEL[r.mode] ?? r.mode) : r.kind === "limpeza" ? "Limpeza" : r.kind}</td>
                  <td className="px-4 py-2 text-muted">{r.kind === "legado"
                      ? `${r.stats.vehicles ?? 0} veículos, ${r.stats.applications ?? 0} aplicações`
                      : r.kind === "limpeza"
                        ? `${r.stats.merged ?? 0} juntados, ${r.stats.empty ?? 0} vazios removidos`
                        : "—"}</td>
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
