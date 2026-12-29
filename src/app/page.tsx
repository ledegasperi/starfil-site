import { BannerSlot } from "@/components/banner-slot";
import { TypeCard } from "@/components/type-card";
import { SearchBox } from "@/components/search-box";
import { VehicleSearch } from "@/components/vehicle-search";
import { catalogStats, positionsWithProducts } from "@/lib/catalog";

export const dynamic = "force-dynamic";

// Prévia: ?layout=b mostra a opção B (banner ao lado da busca); padrão é a opção A
export default async function Home({ searchParams }: PageProps<"/">) {
  const layout = (await searchParams).layout === "b" ? "b" : "a";
  // Só os tipos que têm filtro cadastrado
  const [stats, types] = await Promise.all([catalogStats(), positionsWithProducts()]);
  return (
    <>
      {layout === "a" ? (
        <>
          {/* Opção A: banner largo no topo e faixa escura compacta com as buscas */}
          <BannerSlot desktop="1920 × 480 px" mobile="1080 × 720 px" className="aspect-[3/2] w-full sm:aspect-[4/1]" />
          <section className="bg-ink text-white">
            <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-6 sm:px-6">
              <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Encontre o filtro certo em segundos.</h1>
              <SearchBox small />
              <div className="flex flex-col gap-3 rounded-xl bg-ink-2 p-4">
                <h2 className="font-display text-base font-bold">Buscar por veículo</h2>
                <VehicleSearch dark gridClassName="grid-cols-2 lg:grid-cols-6" />
              </div>
            </div>
          </section>
        </>
      ) : (
        /* Opção B: busca compacta à esquerda e banner à direita */
        <section className="bg-ink text-white">
          <div className="mx-auto grid max-w-6xl gap-5 px-4 py-6 sm:px-6 lg:grid-cols-[440px_1fr] lg:items-stretch">
            <div className="flex flex-col gap-4 rounded-xl bg-ink-2 p-5">
              <h1 className="font-display text-2xl font-extrabold leading-tight">Encontre o filtro certo em segundos.</h1>
              <SearchBox small short />
              <h2 className="pt-1 font-display text-base font-bold">Buscar por veículo</h2>
              <VehicleSearch dark gridClassName="grid-cols-2" />
            </div>
            <BannerSlot desktop="1360 × 1000 px" mobile="1360 × 1000 px" className="order-first aspect-[1.36] rounded-xl lg:order-none lg:aspect-auto" />
          </div>
        </section>
      )}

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
