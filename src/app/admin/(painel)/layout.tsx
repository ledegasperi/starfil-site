import Link from "next/link";
import { redirect } from "next/navigation";
import { endSession, requireUser } from "@/lib/auth";

export const metadata = { robots: { index: false } };
export const dynamic = "force-dynamic";

async function sair() {
  "use server";
  await endSession();
  redirect("/admin/entrar");
}

export default async function PainelLayout({ children }: LayoutProps<"/admin">) {
  const user = await requireUser();
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line pb-4">
        <span className="font-display text-lg font-bold">Admin</span>
        <nav aria-label="Admin" className="flex flex-wrap gap-5 text-[15px] font-medium">
          <Link href="/admin">Painel</Link>
          <Link href="/admin/produtos">Produtos</Link>
          <Link href="/admin/importar">Importar planilha</Link>
          <Link href="/admin/imagens">Imagens</Link>
          <Link href="/admin/importacoes">Histórico</Link>
          <Link href="/admin/conferencia">Conferência</Link>
          <Link href="/admin/links">Links de visualização</Link>
        </nav>
        <form action={sair} className="ml-auto flex items-center gap-3 text-sm text-muted">
          {user.name}
          <button type="submit" className="rounded-md border border-line px-3 py-1.5 text-ink hover:border-brand">Sair</button>
        </form>
      </div>
      {children}
    </div>
  );
}
