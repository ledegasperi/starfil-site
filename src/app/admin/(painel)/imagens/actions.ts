"use server";
import { and, eq, like } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { productImages } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { UPLOAD_PREFIX, uploadImage, type UploadResult } from "@/lib/images/sync";

/** Recebe uma foto por vez (a Vercel limita cada envio a 4,5 MB). */
export async function enviarFoto(formData: FormData): Promise<UploadResult> {
  await requireUser();
  const file = formData.get("foto");
  if (!(file instanceof File) || file.size === 0) return { file: "?", status: "erro", message: "Arquivo vazio" };
  // O navegador pode ter reduzido a foto; o nome original vem à parte.
  const name = String(formData.get("nome") || file.name);
  const r = await uploadImage(name, Buffer.from(await file.arrayBuffer()));
  if (r.status === "ok") {
    revalidatePath("/produto/[slug]", "page");
    revalidatePath("/admin/imagens");
  }
  return r;
}

export async function removerFoto(formData: FormData) {
  await requireUser();
  const id = Number(formData.get("id"));
  await db.delete(productImages).where(and(eq(productImages.id, id), like(productImages.sourcePath, `${UPLOAD_PREFIX}%`)));
  revalidatePath("/produto/[slug]", "page");
  revalidatePath("/admin/imagens");
}
