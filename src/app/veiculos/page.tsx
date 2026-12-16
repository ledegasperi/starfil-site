import type { Metadata } from "next";
import { BackHome } from "@/components/back-home";
import Link from "next/link";
import { CopyCodes } from "@/components/copy-codes";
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
  // O ano não esconde versões: as que cobrem o ano vêm primeiro, as outras ficam recolhidas.
  const [all, options] = await Promise.all([
    hasFilter ? findVehicles({ ...filter, year: undefined }) : [],
    vehicleOptions(filter),
  ]);
  const covers = (v: (typeof all)[number]) =>
    !filter.year || ((v.yearFrom == null || v.yearFrom <= filter.year) && (v.yearTo == null || v.yearTo >= filter.year));
  const results = all.filter(covers);
  const others = filter.year ? all.filter((v) => !covers(v)) : [];

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6">
      <BackHome />
      <div className="flex flex-col gap-4">
        <h1 className="font-display text-3xl font-bold">Buscar por veículo</h1>
        <VehicleSearch initial={{ segmento, montadora, modelo, ano, motor }} initialOptions={options} />
      </div>

      {hasFilter && (
        <section aria-live="polite" className="flex flex-col gap-4">
          <p className="text-muted">
            {results.length === 0
              ? filter.year && others.length
                ? `Nenhuma versão cadastrada cobre ${filter.year}. Veja as outras versões abaixo.`
                : "Nenhum veículo encontrado com esses filtros."
              : `${results.length}${all.length === 200 ? "+" : ""} veículo(s) encontrado(s)${filter.year ? ` para ${filter.year}` : ""}`}
          </p>
          <ul className="flex flex-col gap-4">
            {results.map((v) => (
              <VehicleCard key={v.vehicleId} v={v} />
            ))}
          </ul>
          {others.length > 0 && (
            <details className="rounded-xl border border-dashed border-line p-4">
              <summary className="cursor-pointer font-semibold">
                {others.length} outra(s) versão(ões) que não cobrem {filter.year}
              </summary>
              <ul className="mt-4 flex flex-col gap-4 opacity-80">
                {others.map((v) => (
                  <VehicleCard key={v.vehicleId} v={v} />
                ))}
              </ul>
            </details>
          )}
        </section>
      )}
    </div>
  );
}

type Vehicle = Awaited<ReturnType<typeof findVehicles>>[number];

function VehicleCard({ v }: { v: Vehicle }) {
  const byPos = POSITION_ORDER.map((p) => ({ p, items: v.filters.filter((f) => f.position === p) })).filter((x) => x.items.length);
  const title = `${v.manufacturer} ${v.model}${v.engine ? ` ${v.engine}` : ""}`;
  const copyText = [
    `${title} (${formatYearRange(v.yearFrom, v.monthFrom, v.yearTo, v.monthTo)})`,
    ...byPos.map(({ p, items }) => `${POSITIONS[p]}: ${items.map((f) => f.code).join(", ")}`),
  ].join("\n");
  return (
    <li className="rounded-xl border border-line p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-xl font-bold">
          {v.manufacturer} {v.model} <span className="font-medium text-muted">{v.engine}</span>
        </h2>
        <div className="flex items-center gap-3">
          <span className="text-sm text-muted">
            {formatYearRange(v.yearFrom, v.monthFrom, v.yearTo, v.monthTo)} · {SEGMENTS[v.segment]}
          </span>
          {byPos.length > 0 && <CopyCodes text={copyText} />}
        </div>
      </div>
      {(v.version || v.fuel) && <p className="mt-1 text-sm text-muted">{[v.version, v.fuel].filter(Boolean).join(" · ")}</p>}
      <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {byPos.map(({ p, items }) => (
          <div key={p} className="flex flex-col gap-1.5">
            <dt className="text-xs font-semibold uppercase tracking-wider text-brand-dark">
              {POSITIONS[p]}
              {p === "ar_cabine" && v.cabinFilterLocation ? ` (local ${v.cabinFilterLocation})` : ""}
            </dt>
            <dd className="flex flex-wrap gap-2">
              {items.map((f) => (
                <Link
                  key={f.slug}
                  href={`/produto/${f.slug}`}
                  className={`flex items-center gap-2 rounded-lg border border-line p-1.5 pr-3 no-underline hover:border-brand ${f.status === "fora_de_linha" ? "text-muted line-through" : "text-ink"}`}
                >
                  {f.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={`/img/${f.image}-thumb.webp`} alt="" width={48} height={36} loading="lazy" className="h-9 w-12 rounded object-contain" />
                  ) : (
                    <span className="h-9 w-12 rounded bg-paper" aria-hidden />
                  )}
                  <span className="font-display text-[15px] font-bold">{f.code}</span>
                </Link>
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </li>
  );
}
