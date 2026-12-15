import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { listProductsByPosition } from "@/lib/catalog";
import { POSITIONS, positionFromSlug } from "@/lib/labels";

export const revalidate = 300;

export async function generateMetadata({ params }: PageProps<"/catalogo/[tipo]">): Promise<Metadata> {
  const pos = positionFromSlug((await params).tipo);
  return pos ? { title: `${POSITIONS[pos]} Starfil` } : {};
}

export default async function TipoPage({ params }: PageProps<"/catalogo/[tipo]">) {
  const pos = positionFromSlug((await params).tipo);
  if (!pos) notFound();
  const list = await listProductsByPosition(pos);
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6">
      <nav aria-label="Trilha" className="text-sm text-muted">
        <Link href="/">Início</Link> › <Link href="/catalogo">Catálogo</Link> › <span className="text-ink">{POSITIONS[pos]}</span>
      </nav>
      <h1 className="font-display text-3xl font-bold">
        {POSITIONS[pos]} <span className="text-lg font-normal text-muted">({list.length})</span>
      </h1>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-3">
        {list.map((p) => (
          <li key={p.slug}>
            <Link href={`/produto/${p.slug}`} className="flex flex-col gap-1 rounded-xl border border-line p-4 no-underline hover:border-brand">
              <span className="font-display text-lg font-bold">{p.code}</span>
              <span className="text-sm text-muted">{p.vehicles} veículo(s)</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
