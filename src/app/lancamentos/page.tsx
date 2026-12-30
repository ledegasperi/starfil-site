import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { listLaunches } from "@/lib/catalog";
import { LAUNCH_SHEETS } from "@/lib/launch-sheets";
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
        {LAUNCH_SHEETS.length > 0 && (
          <ul className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
            {LAUNCH_SHEETS.map((f) => (
              <li key={f.code} className="flex flex-col gap-2">
                <a
                  href={`/fichas/${f.code}.webp`}
                  target="_blank"
                  rel="noreferrer"
                  className="block overflow-hidden rounded-xl border border-line shadow-sm transition-shadow hover:shadow-lg"
                  title="Abrir a ficha ampliada"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/fichas/${f.code}-800.webp`}
                    width={800}
                    height={876}
                    alt={`Ficha de lançamento ${f.code}, ${f.type}`}
                    className="h-auto w-full"
                    loading="lazy"
                  />
                </a>
                <div className="flex flex-col gap-1">
                  <span>
                    <span className="block font-display text-lg font-bold leading-tight">{f.code}</span>
                    <span className="block text-sm text-muted">{f.type}</span>
                  </span>
                  <span className="flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold">
                    <a href={`/fichas/${f.code}.webp`} target="_blank" rel="noreferrer">
                      Ampliar ficha
                    </a>
                    <Link href={`/produto/${f.slug}`}>Ver produto</Link>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
        {LAUNCH_SHEETS.length > 0 && list.length === 0 ? null : list.length === 0 ? (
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
