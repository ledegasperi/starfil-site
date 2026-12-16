import { asc, desc, sql } from "drizzle-orm";
import Link from "next/link";
import { db } from "@/db";
import { crossReferences, products } from "@/db/schema";
import { normalizeCode } from "@/lib/codes";
import { POSITIONS, STATUS_LABELS } from "@/lib/labels";

export default async function ProdutosAdminPage({ searchParams }: PageProps<"/admin/produtos">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const norm = normalizeCode(q);
  const excluido = typeof sp.excluido === "string" ? sp.excluido : null;

  const cols = {
    id: products.id,
    code: products.code,
    position: products.position,
    status: products.status,
    line: products.line,
    updatedAt: products.updatedAt,
  };
  // Pelo código Starfil ou por um código de concorrente/original
  const list = norm
    ? await db
        .select(cols)
        .from(products)
        .where(
          sql`${products.codeNorm} like ${`%${norm}%`} or exists (select 1 from ${crossReferences} r
              where r.product_id = ${products.id} and r.code_norm = ${norm})`,
        )
        .orderBy(sql`${products.codeNorm} <> ${norm}`, asc(products.codeNorm))
        .limit(60)
    : await db.select(cols).from(products).orderBy(desc(products.updatedAt)).limit(15);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-2xl font-bold">Produtos</h1>
      {excluido && (
        <p className="rounded-lg border border-line bg-paper px-4 py-3">Produto {excluido} excluído.</p>
      )}
      <form className="flex flex-wrap gap-3">
        <input
          name="q"
          defaultValue={q}
          autoFocus
          placeholder="Código Starfil, de concorrente ou original"
          className="h-12 min-w-72 flex-1 rounded-lg border border-line px-4 text-[15px]"
        />
        <button type="submit" className="h-12 rounded-lg bg-ink px-6 font-semibold text-white hover:bg-brand">
          Localizar
        </button>
      </form>
      <p className="text-sm text-muted">
        {norm ? `${list.length}${list.length === 60 ? "+" : ""} resultado(s) para "${q}"` : "Editados por último"}
      </p>
      {list.length > 0 && (
        <ul className="zebra divide-y divide-line rounded-xl border border-line">
          {list.map((p) => (
            <li key={p.id}>
              <Link href={`/admin/produtos/${p.id}`} className="flex items-baseline gap-4 px-4 py-2.5 no-underline hover:bg-paper">
                <span className="w-32 shrink-0 font-display text-[17px] font-bold">{p.code}</span>
                <span className="min-w-0 flex-1 truncate text-sm text-muted">
                  {[p.position ? POSITIONS[p.position] : "Sem tipo", p.line && `Linha ${p.line}`, STATUS_LABELS[p.status]]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
                <span className="text-sm font-medium text-brand">Editar</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
