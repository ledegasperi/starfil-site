import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import Link from "next/link";
import { notFound } from "next/navigation";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { crossReferences, products } from "@/db/schema";
import { OLD_CODE_BRAND, slugify } from "@/lib/codes";
import { POSITIONS, type Position } from "@/lib/labels";

export const revalidate = 300;

async function load(marca: string) {
  const rows = await db.execute<{ brand: string; code: string; pcode: string; slug: string; position: Position | null }>(sql`
    select c.brand, c.code, p.code as pcode, p.slug, p.position
    from ${crossReferences} c join ${products} p on p.id = c.product_id
    where not c.is_original and c.brand <> ${OLD_CODE_BRAND}
      and regexp_replace(lower(unaccent(c.brand)), '[^a-z0-9]+', '-', 'g') = ${marca}
    order by c.code_norm, p.code
  `);
  return [...rows];
}

export async function generateMetadata({ params }: PageProps<"/equivalencias/[marca]">): Promise<Metadata> {
  const rows = await load((await params).marca);
  if (!rows.length) return {};
  return {
    title: `Equivalências ${rows[0].brand} x Starfil`,
    description: `Tabela de conversão de ${rows.length} códigos ${rows[0].brand} para filtros Starfil.`,
  };
}

export default async function EquivalenciasMarcaPage({ params }: PageProps<"/equivalencias/[marca]">) {
  const marca = (await params).marca;
  if (marca !== slugify(marca)) notFound();
  const rows = await load(marca);
  if (!rows.length) notFound();
  const brand = rows[0].brand;
  return (
    <>
      <PageHeader title={`Equivalências ${brand} x Starfil`} trail={[{ label: `Equivalências ${brand}` }]} />
      <div className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-10 sm:px-6">
        <p className="text-muted">
          {rows.length} códigos {brand} com filtro Starfil correspondente.
        </p>
        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full text-left text-[15px]">
            <thead className="bg-paper text-sm text-muted">
              <tr>
                <th className="px-4 py-3 font-semibold">{brand}</th>
                <th className="px-4 py-3 font-semibold">Starfil</th>
                <th className="px-4 py-3 font-semibold">Tipo</th>
              </tr>
            </thead>
            <tbody className="zebra">
              {rows.map((r, i) => (
                <tr key={i} className="border-t border-line">
                  <td className="px-4 py-2 font-semibold">{r.code}</td>
                  <td className="px-4 py-2">
                    <Link href={`/produto/${r.slug}`} className="font-semibold text-brand-dark underline">
                      {r.pcode}
                    </Link>
                  </td>
                  <td className="px-4 py-2 text-muted">{r.position ? POSITIONS[r.position] : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
