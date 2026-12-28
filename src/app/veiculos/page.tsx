import type { Metadata } from "next";
import { BackHome } from "@/components/back-home";
import { CopyCodes } from "@/components/copy-codes";
import { cellFilters, COLUMNS, FilterCell, FilterLines, usedColumns, type RowFilter } from "@/components/filter-columns";
import { VehicleSearch } from "@/components/vehicle-search";
import { findVehicles, vehicleOptions } from "@/lib/catalog";
import { formatYearRange, isSegment, SEGMENTS } from "@/lib/labels";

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
          {results.length > 0 && <VehicleTable list={results} />}
          {others.length > 0 && (
            <details className="rounded-xl border border-dashed border-line p-4">
              <summary className="cursor-pointer font-semibold">
                {others.length} outra(s) versão(ões) que não cobrem {filter.year}
              </summary>
              <div className="mt-4 opacity-80">
                <VehicleTable list={others} />
              </div>
            </details>
          )}
        </section>
      )}
    </div>
  );
}

type Vehicle = Awaited<ReturnType<typeof findVehicles>>[number];

const rowFilters = (v: Vehicle): RowFilter[] =>
  v.filters.map((f) => ({ code: f.code, slug: f.slug, position: f.position, image: f.image, outOfLine: f.status === "fora_de_linha" }));

function copyText(v: Vehicle) {
  const title = `${v.manufacturer} ${v.model}${v.engine ? ` ${v.engine}` : ""}`;
  return [
    `${title} (${formatYearRange(v.yearFrom, v.monthFrom, v.yearTo, v.monthTo)})`,
    ...COLUMNS.map((c) => ({ c, items: cellFilters(rowFilters(v), c.key) }))
      .filter((x) => x.items.length)
      .map(({ c, items }) => `${c.long}: ${items.map((f) => f.code).join(", ")}`),
  ].join("\n");
}

/** Uma linha por veículo e uma coluna por tipo de filtro (cartões no celular). */
function VehicleTable({ list }: { list: Vehicle[] }) {
  const rows = list.map((v) => ({ v, filters: rowFilters(v) }));
  const cols = usedColumns(rows);
  return (
    <>
      <div className="hidden overflow-x-auto rounded-xl border border-line md:block">
        <table className="w-full text-left text-[15px]">
          <thead className="bg-paper text-sm text-muted">
            <tr>
              <th className="px-4 py-2 font-semibold">Veículo</th>
              <th className="px-3 py-2 font-semibold">Motor</th>
              <th className="px-3 py-2 font-semibold">Anos</th>
              {cols.map((c) => (
                <th key={c.key} className="px-3 py-2 font-semibold">
                  {c.label}
                </th>
              ))}
              <th className="px-3 py-2">
                <span className="sr-only">Copiar</span>
              </th>
            </tr>
          </thead>
          <tbody className="zebra">
            {rows.map(({ v, filters }) => (
              <tr key={v.vehicleId} className="border-t border-line align-top">
                <td className="px-4 py-2">
                  <span className="font-semibold">
                    {v.manufacturer} {v.model}
                  </span>
                  {(v.version || v.fuel) && <span className="block text-sm text-muted">{[v.version, v.fuel].filter(Boolean).join(" · ")}</span>}
                </td>
                <td className="px-3 py-2">{v.engine ?? "–"}</td>
                <td className="px-3 py-2">
                  <span className="whitespace-nowrap">{formatYearRange(v.yearFrom, v.monthFrom, v.yearTo, v.monthTo)}</span>
                  <span className="block text-sm text-muted">{SEGMENTS[v.segment]}</span>
                </td>
                {cols.map((c) => (
                  <FilterCell key={c.key} filters={filters} col={c} />
                ))}
                <td className="px-3 py-2">{filters.length > 0 && <CopyCodes text={copyText(v)} />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="zebra flex flex-col divide-y divide-line rounded-xl border border-line md:hidden">
        {rows.map(({ v, filters }) => (
          <li key={v.vehicleId} className="flex flex-col gap-0.5 px-4 py-3 text-[15px]">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-semibold">
                {v.manufacturer} {v.model} {v.engine && <span className="font-normal">{v.engine}</span>}
              </span>
              <span className="whitespace-nowrap text-sm">{formatYearRange(v.yearFrom, v.monthFrom, v.yearTo, v.monthTo)}</span>
            </div>
            {(v.version || v.fuel) && <span className="text-sm text-muted">{[v.version, v.fuel].filter(Boolean).join(" · ")}</span>}
            <FilterLines filters={filters} />
            {filters.length > 0 && (
              <span className="mt-1">
                <CopyCodes text={copyText(v)} />
              </span>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
