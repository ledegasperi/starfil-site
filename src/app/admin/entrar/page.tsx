import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { currentUser, startSession, verifyPassword } from "@/lib/auth";

export const metadata: Metadata = { title: "Entrar no admin", robots: { index: false } };

async function login(formData: FormData) {
  "use server";
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("senha") ?? "");
  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (!user || !(await verifyPassword(password, user.passwordHash))) redirect("/admin/entrar?erro=1");
  await startSession(user.id);
  redirect("/admin");
}

export default async function EntrarPage({ searchParams }: PageProps<"/admin/entrar">) {
  if (await currentUser()) redirect("/admin");
  const erro = (await searchParams).erro;
  return (
    <div className="mx-auto flex max-w-sm flex-col gap-6 px-4 py-16">
      <h1 className="font-display text-3xl font-bold">Admin Starfil</h1>
      {erro && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-brand-dark">E-mail ou senha incorretos.</p>}
      <form action={login} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          E-mail
          <input name="email" type="email" required autoComplete="username" className="h-11 rounded-lg border border-line px-3 text-base" />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Senha
          <input name="senha" type="password" required autoComplete="current-password" className="h-11 rounded-lg border border-line px-3 text-base" />
        </label>
        <button type="submit" className="h-11 rounded-lg bg-ink font-semibold text-white hover:bg-brand">Entrar</button>
      </form>
    </div>
  );
}
