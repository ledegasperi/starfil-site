import type { Metadata } from "next";
import { BackHome } from "@/components/back-home";
import { TypeCard } from "@/components/type-card";
import { positionsWithProducts } from "@/lib/catalog";

export const metadata: Metadata = { title: "Catálogo de filtros" };

// Só os tipos que têm filtro cadastrado
export const revalidate = 300;

export default async function CatalogoPage() {
  const types = await positionsWithProducts();
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6">
      <BackHome />
      <h1 className="font-display text-3xl font-bold">Catálogo</h1>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-4">
        {types.map(({ position: p, count }) => (
            <TypeCard key={p} position={p} count={count} />
          ))}
      </div>
    </div>
  );
}
