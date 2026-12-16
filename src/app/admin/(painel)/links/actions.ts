"use server";
import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { previewLinks } from "@/db/schema";
import { requireUser } from "@/lib/auth";

const num = (f: FormData, k: string) => Math.max(0, Math.floor(Number(f.get(k)) || 0));

export async function gerarLink(formData: FormData) {
  await requireUser();
  const minutes = num(formData, "dias") * 1440 + num(formData, "horas") * 60 + num(formData, "minutos");
  if (minutes < 1) redirect("/admin/links?erro=validade");
  const [l] = await db
    .insert(previewLinks)
    .values({
      token: randomBytes(18).toString("base64url"),
      label: String(formData.get("label") ?? "").trim() || null,
      expiresAt: new Date(Date.now() + minutes * 60_000),
    })
    .returning({ id: previewLinks.id });
  revalidatePath("/admin/links");
  redirect(`/admin/links?novo=${l.id}`);
}

export async function cancelarLink(formData: FormData) {
  await requireUser();
  await db.update(previewLinks).set({ revokedAt: new Date() }).where(eq(previewLinks.id, Number(formData.get("id"))));
  revalidatePath("/admin/links");
}
