import type { Metadata } from "next";
import { BackHome } from "@/components/back-home";
import Link from "next/link";
import { notFound } from "next/navigation";
import { listProductsByPosition } from "@/lib/catalog";
import { TypeCatalog, type TypeCatalogRow } from "@/components/type-catalog";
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
  // A mesma montadora pode vir grafada de jeitos diferentes (DAF/Daf): fica a primeira
  const makerName = new Map<string, string>();
  const rows: TypeCatalogRow[] = list.map((p) => ({
    code: p.code,
    slug: p.slug,
    status: p.status,
    text: p.sample ?? p.summary ?? "",
    line: p.line || null,
    image: p.image,
    makers: [
      ...new Set(
        (p.makers ?? []).map((m) => {
          const k = m.toLocaleLowerCase("pt-BR");
          if (!makerName.has(k)) makerName.set(k, m);
          return makerName.get(k)!;
        }),
      ),
    ],
  }));
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6">
      <BackHome />
      <nav aria-label="Trilha" className="text-sm text-muted">
        <Link href="/">Início</Link> › <Link href="/catalogo">Catálogo</Link> › <span className="text-ink">{POSITIONS[pos]}</span>
      </nav>
      <h1 className="font-display text-3xl font-bold">
        <span className="text-brand">{POSITIONS[pos]}</span> <span className="text-lg font-normal text-muted">({list.length})</span>
      </h1>
      <TypeCatalog rows={rows} />
    </div>
  );
}
