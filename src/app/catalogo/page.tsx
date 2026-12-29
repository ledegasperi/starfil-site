import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { TypeCard } from "@/components/type-card";
import { positionsWithProducts } from "@/lib/catalog";

export const metadata: Metadata = { title: "Catálogo de filtros" };

// Só os tipos que têm filtro cadastrado
export const revalidate = 300;

export default async function CatalogoPage() {
  const types = await positionsWithProducts();
  return (
    <>
      <PageHeader title="Catálogo" trail={[{ label: "Catálogo" }]} />
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6">
        <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-4">
          {types.map(({ position: p, count }) => (
            <TypeCard key={p} position={p} count={count} />
          ))}
        </div>
      </div>
    </>
  );
}
