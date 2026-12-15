import type { Metadata } from "next";
import Link from "next/link";
import { POSITION_ORDER, POSITION_SLUGS, POSITIONS } from "@/lib/labels";

export const metadata: Metadata = { title: "Catálogo de filtros" };

export default function CatalogoPage() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6">
      <h1 className="font-display text-3xl font-bold">Catálogo</h1>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-4">
        {POSITION_ORDER.map((p) => (
          <Link key={p} href={`/catalogo/${POSITION_SLUGS[p]}`} className="rounded-xl border border-line p-5 font-semibold no-underline hover:border-brand">
            {POSITIONS[p]}
          </Link>
        ))}
      </div>
    </div>
  );
}
