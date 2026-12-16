import { asc, desc, eq, isNull, like, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { productImages, products } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { outputFile, syncImages, UPLOAD_PREFIX } from "@/lib/images/sync";
import { removerFoto } from "./actions";
import { Uploader } from "./uploader";

async function sincronizar() {
  "use server";
  await requireUser();
  const src = process.env.IMAGES_SOURCE_DIR;
  if (!src) redirect("/admin/imagens?erro=config");
  const r = await syncImages(src);
  revalidatePath("/produto/[slug]", "page");
  redirect(`/admin/imagens?ok=${r.created + r.updated + r.removed}`);
}

export default async function ImagensPage({ searchParams }: PageProps<"/admin/imagens">) {
  const sp = await searchParams;
  const hasFtp = Boolean(process.env.IMAGES_SOURCE_DIR);
  const [orphans, withoutPhoto, uploaded] = await Promise.all([
    db.select().from(productImages).where(isNull(productImages.productId)).orderBy(asc(productImages.sourcePath)),
    db
      .select({ code: products.code, slug: products.slug })
      .from(products)
      .where(sql`not exists (select 1 from ${productImages} i where i.product_id = ${products.id})`)
      .orderBy(asc(products.codeNorm)),
    db
      .select({ id: productImages.id, hash: productImages.hash, kind: productImages.kind, sort: productImages.sort, code: products.code, slug: products.slug })
      .from(productImages)
      .innerJoin(products, eq(products.id, productImages.productId))
      .where(like(productImages.sourcePath, `${UPLOAD_PREFIX}%`))
      .orderBy(desc(productImages.updatedAt))
      .limit(60),
  ]);
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="mr-auto font-display text-2xl font-bold">Imagens</h1>
        {hasFtp && (
          <form action={sincronizar}>
            <button type="submit" className="h-11 rounded-lg bg-ink px-5 font-semibold text-white hover:bg-brand">Ler a pasta do FTP agora</button>
          </form>
        )}
      </div>
      <p className="text-muted">
        {hasFtp
          ? "A pasta do FTP é lida sozinha a cada 5 minutos. "
          : "Este servidor não tem pasta de FTP: envie as fotos por aqui. "}
        O nome do arquivo é o código do produto: FPL2204.jpg (principal), FPL2204_2.jpg (adicionais) e FPL2204_desenho.jpg
        (desenho técnico).
      </p>
      <Uploader />
      {uploaded.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="font-display text-lg font-bold">Enviadas pelo admin</h2>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {uploaded.map((u) => (
              <li key={u.id} className="flex flex-col gap-1 rounded-xl border border-line p-2 text-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/img/${outputFile(u.hash, "thumb")}`} alt={u.code} className="aspect-[4/3] w-full rounded object-contain" />
                <a href={`/produto/${u.slug}`} className="font-semibold">
                  {u.code}
                  {u.kind === "desenho" ? " (desenho)" : u.sort > 1 ? ` (${u.sort})` : ""}
                </a>
                <form action={removerFoto}>
                  <input type="hidden" name="id" value={u.id} />
                  <button type="submit" className="text-xs text-brand-dark underline">Remover</button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}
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
