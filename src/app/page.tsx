import Image from "next/image";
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
      {/* Opção B: busca compacta à esquerda e banner (1360 × 1000) à direita; no celular o banner vem primeiro */}
      <section className="bg-ink text-white">
        <div className="mx-auto grid max-w-6xl gap-5 px-4 py-6 sm:px-6 lg:grid-cols-[480px_1fr] lg:items-center">
          <div className="flex flex-col gap-4 rounded-xl bg-ink-2 p-5">
            <h1 className="font-display text-2xl font-extrabold leading-tight">Encontre o filtro certo em segundos.</h1>
            <SearchBox small short />
            <h2 className="pt-1 font-display text-base font-bold">Buscar por veículo</h2>
            <VehicleSearch dark gridClassName="grid-cols-2" />
          </div>
          <div className="relative order-first aspect-[1360/1000] overflow-hidden rounded-xl lg:order-none">
            <Image src="/banners/banner-1-lateral.webp" alt="Filtros Starfil para caminhões, tratores e máquinas" fill priority sizes="(min-width: 1024px) 680px, 100vw" className="object-cover" />
          </div>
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
