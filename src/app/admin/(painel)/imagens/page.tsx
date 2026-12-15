import { asc, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { productImages, products } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { syncImages } from "@/lib/images/sync";

async function sincronizar() {
  "use server";
  await requireUser();
  const src = process.env.IMAGES_SOURCE_DIR;
  const out = process.env.IMAGES_OUTPUT_DIR;
  if (!src || !out) redirect("/admin/imagens?erro=config");
  const r = await syncImages(src, out);
  revalidatePath("/produto/[slug]", "page");
  redirect(`/admin/imagens?ok=${r.created + r.updated + r.removed}`);
}

export default async function ImagensPage({ searchParams }: PageProps<"/admin/imagens">) {
  const sp = await searchParams;
  const [orphans, withoutPhoto] = await Promise.all([
    db.select().from(productImages).where(isNull(productImages.productId)).orderBy(asc(productImages.sourcePath)),
    db
      .select({ code: products.code, slug: products.slug })
      .from(products)
      .where(sql`not exists (select 1 from ${productImages} i where i.product_id = ${products.id})`)
      .orderBy(asc(products.codeNorm)),
  ]);
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="mr-auto font-display text-2xl font-bold">Imagens do FTP</h1>
        <form action={sincronizar}>
          <button type="submit" className="h-11 rounded-lg bg-ink px-5 font-semibold text-white hover:bg-brand">Ler a pasta agora</button>
        </form>
      </div>
      <p className="text-muted">
        A pasta é lida sozinha a cada 5 minutos. O nome do arquivo é o código do produto: FPL2204.jpg (principal), FPL2204_2.jpg
        (adicionais) e FPL2204_desenho.jpg (desenho técnico).
      </p>
      {sp.ok !== undefined && <p role="status" className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-900">Pasta lida: {String(sp.ok)} alteração(ões).</p>}
      {sp.erro && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-brand-dark">Pasta de imagens não configurada no servidor.</p>}
      <section className="grid gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-line p-5">
          <h2 className="mb-2 font-display text-lg font-bold">Fotos sem produto ({orphans.length})</h2>
          <p className="mb-3 text-sm text-muted">O nome não corresponde a nenhum código do catálogo. Renomeie no FTP.</p>
          <ul className="flex flex-col gap-1 text-[15px]">
            {orphans.map((o) => <li key={o.id} className="font-mono text-sm">{o.sourcePath}</li>)}
          </ul>
        </div>
        <div className="rounded-xl border border-line p-5">
          <h2 className="mb-2 font-display text-lg font-bold">Produtos sem foto ({withoutPhoto.length})</h2>
          <ul className="flex max-h-96 flex-wrap gap-2 overflow-y-auto text-sm">
            {withoutPhoto.map((p) => (
              <li key={p.slug}><a href={`/produto/${p.slug}`} className="rounded border border-line px-2 py-1">{p.code}</a></li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
