import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { savePendingUpload } from "@/lib/import/uploads";

async function enviar(formData: FormData) {
  "use server";
  await requireUser();
  const file = formData.get("arquivo");
  if (!(file instanceof File) || file.size === 0) redirect("/admin/importar?erro=vazio");
  if (!/\.xlsx$/i.test(file.name)) redirect("/admin/importar?erro=formato");
  const token = await savePendingUpload(file.name, await file.arrayBuffer());
  redirect(`/admin/importar/${token}`);
}

const ERROS: Record<string, string> = {
  vazio: "Escolha um arquivo.",
  formato: "Envie a planilha em .xlsx.",
  expirou: "O arquivo enviado não está mais disponível. Envie de novo.",
};

export default async function ImportarPage({ searchParams }: PageProps<"/admin/importar">) {
  const erro = (await searchParams).erro;
  const msg = typeof erro === "string" ? ERROS[erro] : undefined;
  return (
    <div className="flex max-w-2xl flex-col gap-5">
      <h1 className="font-display text-2xl font-bold">Importar planilha do catálogo</h1>
      <p className="text-muted">
        Envie a planilha de aplicações no formato atual (abas AUTO, CAMINHÃO, TRATOR, COLHEITADEIRA e ONIBUS). Antes de gravar,
        você vê um resumo com o que vai entrar e os problemas encontrados. A importação substitui todas as aplicações.
      </p>
      {msg && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-brand-dark">{msg}</p>}
      <form action={enviar} className="flex flex-col gap-4 rounded-xl border border-line p-5">
        <label className="flex flex-col gap-2 text-sm font-medium">
          Planilha (.xlsx)
          <input name="arquivo" type="file" accept=".xlsx" required className="text-base" />
        </label>
        <button type="submit" className="h-11 self-start rounded-lg bg-ink px-5 font-semibold text-white hover:bg-brand">
          Enviar e conferir
        </button>
      </form>
    </div>
  );
}
