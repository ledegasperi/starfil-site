import Link from "next/link";
import { SearchBox } from "@/components/search-box";
import { VehicleSearch } from "@/components/vehicle-search";
import { catalogStats, positionsWithProducts } from "@/lib/catalog";
import { POSITION_SLUGS, POSITIONS } from "@/lib/labels";

export const dynamic = "force-dynamic";

export default async function Home() {
  // Só os tipos que têm filtro cadastrado
  const [stats, types] = await Promise.all([catalogStats(), positionsWithProducts()]);
  return (
    <>
      <section className="bg-ink text-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-7 px-4 pb-16 pt-16 sm:px-6">
          <h1 className="max-w-3xl font-display text-4xl font-extrabold leading-[1.05] sm:text-6xl">
            Encontre o filtro certo em segundos.
          </h1>
          <p className="max-w-2xl text-lg leading-relaxed text-[#D9D6CF]">
            Digite o código Starfil, o código de outra marca ou o número original da montadora. Ou escolha o veículo.
          </p>
          <SearchBox />
          <p className="-mt-3 text-sm text-[#BDB9B0]">Vários códigos de uma vez? Separe por vírgula.</p>
          <div className="flex flex-col gap-4 rounded-xl bg-ink-2 p-6">
            <h2 className="font-display text-lg font-bold">Buscar por veículo</h2>
            <VehicleSearch dark />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-6 pt-14 sm:px-6">
        <h2 className="mb-5 font-display text-2xl font-bold sm:text-3xl">Navegue por tipo de filtro</h2>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
          {types.map(({ position: p, count }) => (
            <Link
              key={p}
              href={`/catalogo/${POSITION_SLUGS[p]}`}
              className="rounded-xl border border-line p-5 font-semibold no-underline hover:border-brand"
            >
              {POSITIONS[p]} <span className="font-normal text-muted">({count})</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-16 pt-6 text-muted sm:px-6">
        <p>
          {stats.products.toLocaleString("pt-BR")} filtros e {stats.vehicles.toLocaleString("pt-BR")} veículos no catálogo.
        </p>
      </section>
    </>
  );
}
