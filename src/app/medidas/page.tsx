import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import Link from "next/link";
import { PhotoHover } from "@/components/photo-hover";
import { POSITIONS, type Position } from "@/lib/labels";
import { measureOptions, parseMeasure, searchByMeasures, type MeasureField, type MeasureHit } from "@/lib/measures";

export const metadata: Metadata = { title: "Busca por medidas" };
export const dynamic = "force-dynamic";

const TOLERANCES = [1, 2, 3, 5];

function one(v: string | string[] | undefined) {
  return (Array.isArray(v) ? v[0] : v)?.trim() ?? "";
}

const mm = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });

export default async function MedidasPage({ searchParams }: PageProps<"/medidas">) {
  const sp = await searchParams;
  const { fields, threads, types } = await measureOptions();

  const tipo = one(sp.tipo);
  const position = types.some((t) => t.position === tipo) ? (tipo as Position) : undefined;
  const values: Record<string, number> = {};
  for (const f of fields) {
    const n = parseMeasure(one(sp[f.key]));
    if (n !== null) values[f.key] = n;
  }
  const thread = threads.some((t) => t.value === one(sp.rosca)) ? one(sp.rosca) : undefined;
  const tol = Number(one(sp.margem)) || 2;
  const tolerance = TOLERANCES.includes(tol) ? tol : 2;
  const asked = Object.keys(values).length > 0 || !!thread;
  const result = asked ? await searchByMeasures({ position, values, thread, tolerance }) : null;

  return (
    <>
      <PageHeader title="Busca por medidas" trail={[{ label: "Busca por medidas" }]} />
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6">
        <div className="flex flex-col gap-2">
          <p className="text-muted">Tem o filtro na mão? Preencha só as medidas que conseguir tirar. As medidas são em milímetros.</p>
        </div>

        <form method="get" className="flex flex-col gap-5 rounded-xl border border-line bg-paper p-5">
          <div className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-4">
            <label className="flex flex-col gap-1 text-sm font-semibold">
              Tipo de filtro
              <select name="tipo" defaultValue={position ?? ""} className="rounded-lg border border-line bg-white px-3 py-2 font-normal">
                <option value="">Todos</option>
                {types.map((t) => (
                  <option key={t.position} value={t.position}>
                    {POSITIONS[t.position]} ({t.count})
                  </option>
                ))}
              </select>
            </label>
            {fields.map((f) => (
              <label key={f.key} className="flex flex-col gap-1 text-sm font-semibold">
                {f.label} (mm)
                <input
                  name={f.key}
                  inputMode="decimal"
                  defaultValue={one(sp[f.key])}
                  placeholder="—"
                  className="rounded-lg border border-line bg-white px-3 py-2 font-normal"
                />
              </label>
            ))}
            {threads.length > 0 && (
              <label className="flex flex-col gap-1 text-sm font-semibold">
                Rosca
                <select name="rosca" defaultValue={thread ?? ""} className="rounded-lg border border-line bg-white px-3 py-2 font-normal">
                  <option value="">Qualquer</option>
                  {threads.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label} ({t.count})
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="flex flex-col gap-1 text-sm font-semibold">
              Margem
              <select name="margem" defaultValue={String(tolerance)} className="rounded-lg border border-line bg-white px-3 py-2 font-normal">
                {TOLERANCES.map((t) => (
                  <option key={t} value={t}>
                    ± {t} mm
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <button className="rounded-lg bg-brand px-5 py-2.5 font-semibold text-white hover:bg-brand-dark">Buscar</button>
            {asked && (
              <Link href="/medidas" className="text-sm">
                Limpar
              </Link>
            )}
          </div>
        </form>

        {result && (
          <Results
            hits={result.matches.length ? result.matches : result.nearest}
            nearest={!result.matches.length}
            fields={fields}
            asked={Object.keys(values)}
            showThread={threads.length > 0}
            tolerance={tolerance}
          />
        )}
        {!asked && <p className="text-sm text-muted">Dica: altura e diâmetro externo já bastam na maioria dos casos.</p>}
      </div>
    </>
  );
}

function Results({
  hits,
  nearest,
  fields,
  asked,
  showThread,
  tolerance,
}: {
  hits: MeasureHit[];
  nearest: boolean;
  fields: MeasureField[];
  asked: string[];
  showThread: boolean;
  tolerance: number;
}) {
  if (!hits.length) return <p className="text-muted">Nenhum filtro com essas medidas cadastradas.</p>;
  // Colunas: primeiro as medidas buscadas, depois as demais
  const cols = [...fields.filter((f) => asked.includes(f.key)), ...fields.filter((f) => !asked.includes(f.key))];
  return (
    <div className="flex flex-col gap-3">
      <p className="font-semibold">
        {nearest
          ? `Nenhum filtro dentro de ± ${tolerance} mm. Os mais próximos:`
          : `${hits.length} ${hits.length === 1 ? "filtro encontrado" : "filtros encontrados"}, do mais próximo ao mais distante`}
      </p>
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full text-left text-[15px]">
          <thead className="bg-paper text-sm text-muted">
            <tr>
              <th className="px-4 py-3 font-semibold">Código</th>
              <th className="px-4 py-3 font-semibold">Tipo</th>
              {cols.map((f) => (
                <th key={f.key} className={`whitespace-nowrap px-4 py-3 font-semibold ${asked.includes(f.key) ? "text-ink" : ""}`}>
                  {f.label}
                </th>
              ))}
              {showThread && <th className="px-4 py-3 font-semibold">Rosca</th>}
            </tr>
          </thead>
          <tbody className="zebra">
            {hits.map((h) => (
              <tr key={h.slug} className="border-t border-line">
                <td className="whitespace-nowrap px-4 py-3 font-semibold">
                  <PhotoHover image={h.image}>
                    <Link href={`/produto/${h.slug}`}>{h.code}</Link>
                  </PhotoHover>
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-muted">{h.position ? POSITIONS[h.position] : "—"}</td>
                {cols.map((f) => {
                  const v = h.measures[f.key];
                  const d = h.diffs[f.key];
                  return (
                    <td key={f.key} className="whitespace-nowrap px-4 py-3">
                      {v === undefined ? (
                        <span className="text-muted">—</span>
                      ) : (
                        <>
                          {mm(v)}
                          {d !== undefined && (
                            <span className={`ml-1.5 text-xs ${d === 0 ? "text-[#2f7d32]" : Math.abs(d) <= tolerance ? "text-muted" : "text-brand"}`}>
                              {d === 0 ? "exato" : `${d > 0 ? "+" : "−"}${mm(Math.abs(d))}`}
                            </span>
                          )}
                        </>
                      )}
                    </td>
                  );
                })}
                {showThread && <td className="whitespace-nowrap px-4 py-3">{h.thread ?? <span className="text-muted">—</span>}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
