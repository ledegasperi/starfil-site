import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { listLaunches } from "@/lib/catalog";
import { POSITIONS } from "@/lib/labels";

export const metadata: Metadata = { title: "Lançamentos", description: "Os filtros mais novos da Starfil." };
export const dynamic = "force-dynamic";

// Filtros com status "Lançamento" (Admin → Produtos, ou coluna STATUS da planilha)
export default async function LancamentosPage() {
  const list = await listLaunches();
  return (
    <>
      <PageHeader title="Lançamentos" trail={[{ label: "Lançamentos" }]} />
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6">
        {list.length === 0 ? (
          <p className="rounded-xl border border-line bg-paper px-5 py-8 text-center text-muted">Em breve os lançamentos da Starfil aparecem aqui.</p>
        ) : (
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {list.map((p) => (
              <li key={p.slug}>
                <Link href={`/produto/${p.slug}`} className="group flex flex-col gap-2 rounded-xl border border-line p-3 no-underline hover:border-brand">
                  <span className="flex aspect-square items-center justify-center overflow-hidden rounded-lg bg-paper">
                    {p.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={`/img/${p.image}-thumb.webp`} alt="" className="h-full w-full object-contain" />
                    ) : (
                      <span className="text-sm text-muted">Foto em breve</span>
                    )}
                  </span>
                  <span className="font-display text-lg font-bold group-hover:text-brand">{p.code}</span>
                  {p.position && <span className="text-sm text-muted">{POSITIONS[p.position]}</span>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
