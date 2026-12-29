import Link from "next/link";
import { TypeCard } from "@/components/type-card";
import { SearchBox } from "@/components/search-box";
import { VehicleSearch } from "@/components/vehicle-search";
import { catalogStats, positionsWithProducts } from "@/lib/catalog";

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
          <SearchBox />
          <p className="-mt-3 text-sm text-[#BDB9B0]">Vários códigos de uma vez? Separe por vírgula.</p>
          <div className="flex flex-col gap-4 rounded-xl bg-ink-2 p-6">
            <h2 className="font-display text-lg font-bold">Buscar por veículo</h2>
            <VehicleSearch dark />
          </div>
          <p className="-mt-3 text-sm text-[#BDB9B0]">
            Tem o filtro na mão e não acha o código? <Link href="/medidas" className="font-semibold text-white">Busque por medidas</Link>.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-6 pt-14 sm:px-6">
        <h2 className="mb-5 font-display text-2xl font-bold sm:text-3xl">Navegue por tipo de filtro</h2>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-4">
          {types.map(({ position: p, count }) => (
            <TypeCard key={p} position={p} count={count} />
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
