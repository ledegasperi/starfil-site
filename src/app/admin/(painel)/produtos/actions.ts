"use server";
import { and, eq, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { applications, crossReferences, manufacturerAliases, manufacturers, products, productSpecs, vehicles } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { normalizeCode, OLD_CODE_BRAND, productSlug, slugify } from "@/lib/codes";
import { isPosition, isSegment, STATUS_LABELS } from "@/lib/labels";

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const orNull = (s: string) => (s === "" ? null : s);
const year = (s: string) => {
  const n = Number(s);
  return s && Number.isInteger(n) && n > 1900 && n < 2100 ? n : null;
};

/** Depois de qualquer edição, o site público mostra o dado novo na hora. */
function refresh(id: number) {
  revalidatePath("/", "layout");
  revalidatePath(`/admin/produtos/${id}`);
}

function back(id: number, msg: string): never {
  redirect(`/admin/produtos/${id}?ok=${encodeURIComponent(msg)}`);
}

export async function salvarDados(formData: FormData) {
  await requireUser();
  const id = Number(formData.get("id"));
  const code = text(formData, "code");
  const codeNorm = normalizeCode(code);
  if (!codeNorm) redirect(`/admin/produtos/${id}?erro=${encodeURIComponent("O código não pode ficar vazio")}`);
  const clash = await db
    .select({ id: products.id })
    .from(products)
    .where(and(eq(products.codeNorm, codeNorm), ne(products.id, id)));
  if (clash.length) redirect(`/admin/produtos/${id}?erro=${encodeURIComponent(`Já existe outro produto com o código ${code}`)}`);
  const position = text(formData, "position");
  const status = text(formData, "status");
  await db
    .update(products)
    .set({
      code,
      codeNorm,
      slug: productSlug(code),
      position: isPosition(position) ? position : null,
      status: status in STATUS_LABELS ? (status as keyof typeof STATUS_LABELS) : "ativo",
      line: orNull(text(formData, "line")),
      name: orNull(text(formData, "name")),
      description: orNull(text(formData, "description")),
      applicationSummary: orNull(text(formData, "applicationSummary")),
      updatedAt: sql`now()`,
    })
    .where(eq(products.id, id));
  refresh(id);
  back(id, "Dados salvos");
}

/** Linhas numeradas do formulário: campo_0, campo_1... até "rows". */
function rowsOf(formData: FormData, fields: string[]) {
  const n = Number(formData.get("rows")) || 0;
  return Array.from({ length: n }, (_, i) => {
    const r: Record<string, string> = {};
    for (const f of fields) r[f] = text(formData, `${f}_${i}`);
    r.remove = formData.get(`remove_${i}`) ? "1" : "";
    return r;
  });
}

export async function salvarEspecificacoes(formData: FormData) {
  await requireUser();
  const id = Number(formData.get("id"));
  const rows = rowsOf(formData, ["label", "value", "unit"]).filter((r) => !r.remove && r.label && r.value);
  const seen = new Set<string>();
  const values = rows
    .map((r, i) => ({ productId: id, key: slugify(r.label).replace(/-/g, "_"), label: r.label, value: r.value, unit: orNull(r.unit), sort: i }))
    .filter((v) => v.key && !seen.has(v.key) && seen.add(v.key));
  await db.transaction(async (tx) => {
    await tx.delete(productSpecs).where(eq(productSpecs.productId, id));
    if (values.length) await tx.insert(productSpecs).values(values);
    await tx.update(products).set({ updatedAt: sql`now()` }).where(eq(products.id, id));
  });
  refresh(id);
  back(id, "Especificações salvas");
}

export async function salvarEquivalencias(formData: FormData) {
  await requireUser();
  const id = Number(formData.get("id"));
  const rows = rowsOf(formData, ["brand", "code", "original"]).filter((r) => !r.remove && r.brand && normalizeCode(r.code));
  const seen = new Set<string>();
  const values = rows
    .map((r) => ({ productId: id, brand: r.brand, code: r.code, codeNorm: normalizeCode(r.code), isOriginal: r.original === "1" }))
    .filter((v) => {
      const k = `${v.brand.toLowerCase()}|${v.codeNorm}`;
      return !seen.has(k) && seen.add(k);
    });
  await db.transaction(async (tx) => {
    // O código do site antigo (FAC) não aparece no formulário e fica como está
    await tx.delete(crossReferences).where(and(eq(crossReferences.productId, id), ne(crossReferences.brand, OLD_CODE_BRAND)));
    if (values.length) await tx.insert(crossReferences).values(values).onConflictDoNothing();
    await tx.update(products).set({ updatedAt: sql`now()` }).where(eq(products.id, id));
  });
  refresh(id);
  back(id, "Equivalências salvas");
}

export async function adicionarAplicacao(formData: FormData) {
  await requireUser();
  const id = Number(formData.get("id"));
  const segment = text(formData, "segment");
  const position = text(formData, "position");
  const maker = text(formData, "manufacturer");
  const model = text(formData, "model");
  if (!isSegment(segment) || !isPosition(position) || !maker || !model) {
    redirect(`/admin/produtos/${id}?erro=${encodeURIComponent("Preencha linha, montadora, modelo e tipo")}#aplicacoes`);
  }
  await db.transaction(async (tx) => {
    const alias = await tx
      .select({ id: manufacturerAliases.manufacturerId })
      .from(manufacturerAliases)
      .where(eq(manufacturerAliases.alias, maker));
    let mfrId = alias[0]?.id;
    if (!mfrId) {
      await tx.insert(manufacturers).values({ name: maker, slug: slugify(maker) }).onConflictDoNothing();
      [{ id: mfrId }] = await tx.select({ id: manufacturers.id }).from(manufacturers).where(eq(manufacturers.slug, slugify(maker)));
    }
    const [v] = await tx
      .insert(vehicles)
      .values({
        segment,
        manufacturerId: mfrId,
        model,
        modelSlug: slugify(model),
        engine: orNull(text(formData, "engine")),
        version: orNull(text(formData, "version")),
        fuel: orNull(text(formData, "fuel")),
        yearFrom: year(text(formData, "yearFrom")),
        yearTo: year(text(formData, "yearTo")),
      })
      .returning({ id: vehicles.id });
    await tx.insert(applications).values({ vehicleId: v.id, productId: id, position }).onConflictDoNothing();
    await tx.update(products).set({ updatedAt: sql`now()` }).where(eq(products.id, id));
  });
  refresh(id);
  back(id, "Aplicação adicionada");
}

/** Tira o filtro do veículo; o veículo some se ficar sem nenhum filtro. */
export async function removerAplicacao(formData: FormData) {
  await requireUser();
  const id = Number(formData.get("id"));
  const appId = Number(formData.get("appId"));
  await db.transaction(async (tx) => {
    const [a] = await tx
      .delete(applications)
      .where(and(eq(applications.id, appId), eq(applications.productId, id)))
      .returning({ vehicleId: applications.vehicleId });
    if (a) {
      await tx.execute(
        sql`delete from ${vehicles} v where v.id = ${a.vehicleId} and not exists (select 1 from ${applications} x where x.vehicle_id = v.id)`,
      );
    }
  });
  refresh(id);
  back(id, "Aplicação removida");
}

export async function excluirProduto(formData: FormData) {
  await requireUser();
  const id = Number(formData.get("id"));
  const [p] = await db.select({ code: products.code, codeNorm: products.codeNorm }).from(products).where(eq(products.id, id));
  if (!p) redirect("/admin/produtos");
  if (normalizeCode(text(formData, "confirm")) !== p.codeNorm) {
    redirect(`/admin/produtos/${id}?erro=${encodeURIComponent(`Para excluir, digite o código ${p.code}`)}#excluir`);
  }
  await db.transaction(async (tx) => {
    // Especificações, equivalências, aplicações e itens de kit saem em cascata
    await tx.delete(products).where(eq(products.id, id));
    await tx.execute(sql`delete from ${vehicles} v where not exists (select 1 from ${applications} x where x.vehicle_id = v.id)`);
  });
  revalidatePath("/", "layout");
  redirect(`/admin/produtos?excluido=${encodeURIComponent(p.code)}`);
}
