import { HomeBanner, type Banner } from "@/components/home-banner";
import { TypeCard } from "@/components/type-card";
import { SearchBox } from "@/components/search-box";
import { VehicleSearch } from "@/components/vehicle-search";
import { catalogStats, positionsWithProducts } from "@/lib/catalog";

export const dynamic = "force-dynamic";

// Banners do topo (public/banners): computador 3:1 (2172 × 724), celular 3:2 (1080 × 720 ou maior).
// A versão "lateral" (1360 × 1000) fica guardada para a opção B (busca ao lado do banner).
const BANNERS: Banner[] = [
  { desktop: "/banners/banner-1.webp", mobile: "/banners/banner-1-celular.webp", alt: "Filtros Starfil para caminhões, tratores e máquinas" },
  { desktop: "/banners/banner-2.webp", mobile: "/banners/banner-2-celular.webp", alt: "Filtros Starfil para vans, empilhadeiras e geradores" },
];

export default async function Home() {
  // Só os tipos que têm filtro cadastrado
  const [stats, types] = await Promise.all([catalogStats(), positionsWithProducts()]);
  return (
    <>
      <section className="bg-[#20294d] text-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-3 px-4 pb-[27px] pt-5 sm:px-6">
          <h1 className="text-center font-display text-xl font-extrabold sm:text-2xl">Encontre o filtro certo em segundos</h1>
          <div className="w-full">
            <SearchBox small />
          </div>
        </div>
      </section>
      <HomeBanner banners={BANNERS} />
      <section className="bg-[#20294d] text-white">
        <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6">
          <div className="flex flex-col gap-3 rounded-xl bg-[#2b3563] p-4">
            <h2 className="font-display text-base font-bold">Buscar por veículo</h2>
            <VehicleSearch dark gridClassName="grid-cols-2 lg:grid-cols-6" />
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
