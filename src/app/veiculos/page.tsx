import type { Metadata } from "next";
import { ProductChip } from "@/components/product-chip";
import { VehicleSearch } from "@/components/vehicle-search";
import { findVehicles, vehicleOptions } from "@/lib/catalog";
import { formatYearRange, isSegment, POSITION_ORDER, POSITIONS, SEGMENTS } from "@/lib/labels";

export const metadata: Metadata = {
  title: "Buscar filtro por veículo",
  description: "Escolha montadora, modelo, ano e motor e veja todos os filtros Starfil do veículo.",
};

function one(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

export default async function VeiculosPage({ searchParams }: PageProps<"/veiculos">) {
  const sp = await searchParams;
  const segmento = one(sp.segmento);
  const montadora = one(sp.montadora);
  const modelo = one(sp.modelo);
  const ano = one(sp.ano);
  const motor = one(sp.motor);
  const year = Number(ano);

  const filter = {
    segment: isSegment(segmento) ? segmento : "auto" as const,
    manufacturer: montadora,
    model: modelo,
    year: Number.isInteger(year) && year > 1900 ? year : undefined,
    engine: motor,
  };
  const hasFilter = !!(montadora || modelo);
  const [results, options] = await Promise.all([hasFilter ? findVehicles(filter) : [], vehicleOptions(filter)]);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6">
      <div className="flex flex-col gap-4">
        <h1 className="font-display text-3xl font-bold">Buscar por veículo</h1>
        <VehicleSearch initial={{ segmento, montadora, modelo, ano, motor }} initialOptions={options} />
      </div>

      {hasFilter && (
        <section aria-live="polite" className="flex flex-col gap-4">
          <p className="text-muted">
            {results.length === 0
              ? "Nenhum veículo encontrado com esses filtros."
              : `${results.length}${results.length === 200 ? "+" : ""} veículo(s) encontrado(s)`}
          </p>
          <ul className="flex flex-col gap-4">
            {results.map((v) => {
              const byPos = POSITION_ORDER.map((p) => ({ p, items: v.filters.filter((f) => f.position === p) })).filter((x) => x.items.length);
              return (
                <li key={v.vehicleId} className="rounded-xl border border-line p-5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="font-display text-xl font-bold">
                      {v.manufacturer} {v.model} <span className="font-medium text-muted">{v.engine}</span>
                    </h2>
                    <span className="text-sm text-muted">
                      {formatYearRange(v.yearFrom, v.monthFrom, v.yearTo, v.monthTo)} · {SEGMENTS[v.segment]}
                    </span>
                  </div>
                  {(v.version || v.fuel) && (
                    <p className="mt-1 text-sm text-muted">{[v.version, v.fuel].filter(Boolean).join(" · ")}</p>
                  )}
                  <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {byPos.map(({ p, items }) => (
                      <div key={p} className="flex flex-col gap-1.5">
                        <dt className="text-xs font-semibold uppercase tracking-wider text-brand-dark">
                          {POSITIONS[p]}
                          {p === "ar_cabine" && v.cabinFilterLocation ? ` (local ${v.cabinFilterLocation})` : ""}
                        </dt>
                        <dd className="flex flex-wrap gap-2">
                          {items.map((f) => (
                            <ProductChip key={f.slug} code={f.code} slug={f.slug} status={f.status} />
                          ))}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
