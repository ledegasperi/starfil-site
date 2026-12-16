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
      <ul className="divide-y divide-line rounded-xl border border-line">
        {list.map((p) => (
          <li key={p.slug}>
            <Link
              href={`/produto/${p.slug}`}
              className={`flex items-baseline gap-4 px-4 py-2.5 no-underline hover:bg-paper ${p.status === "fora_de_linha" ? "text-muted" : ""}`}
            >
              <span className="w-28 shrink-0 font-display text-[17px] font-bold">{p.code}</span>
              <span className="min-w-0 flex-1 truncate text-sm text-muted">{p.sample ?? p.summary ?? ""}</span>
              <span className="hidden shrink-0 text-sm text-muted sm:inline">
                {p.vehicles > 0 ? `${p.vehicles} veículo${p.vehicles === 1 ? "" : "s"}` : p.line ? `Linha ${p.line}` : ""}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
