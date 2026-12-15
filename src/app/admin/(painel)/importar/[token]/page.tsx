import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { applyLegacyImport } from "@/lib/import/apply";
import { parseLegacyWorkbook } from "@/lib/import/legacy";
import { discardPendingUpload, readPendingUpload } from "@/lib/import/uploads";
import { readWorkbook } from "@/lib/import/xlsx";

async function parse(token: string) {
  const up = await readPendingUpload(token);
  if (!up) return null;
  return { name: up.name, parsed: parseLegacyWorkbook(await readWorkbook(up.data)) };
}

async function confirmar(formData: FormData) {
  "use server";
  const user = await requireUser();
  const token = String(formData.get("token"));
  const r = await parse(token);
  if (!r) redirect("/admin/importar?erro=expirou");
  const result = await applyLegacyImport(r.parsed, { fileName: r.name, userId: user.id });
  await discardPendingUpload(token);
  revalidatePath("/", "layout");
  redirect(`/admin/importacoes?ok=${result.importId}`);
}

async function cancelar(formData: FormData) {
  "use server";
  await requireUser();
  await discardPendingUpload(String(formData.get("token")));
  redirect("/admin/importar");
}

export default async function ConferirPage({ params }: PageProps<"/admin/importar/[token]">) {
  const { token } = await params;
  const r = await parse(token);
  if (!r) redirect("/admin/importar?erro=expirou");
  const { parsed, name } = r;
  const errors = parsed.issues.filter((i) => i.level === "erro");
  const warnings = parsed.issues.filter((i) => i.level === "aviso");
  const summary = new Map<string, number>();
  for (const i of parsed.issues) {
    const k = i.message.replace(/"[^"]*"/g, "“…”").replace(/\d{2}\/\d{4}/g, "…").replace(/\d{4}/g, "…");
    summary.set(k, (summary.get(k) ?? 0) + 1);
  }
  const cards = [
    { label: "Abas lidas", value: parsed.stats.sheets },
    { label: "Veículos", value: parsed.stats.vehicles },
    { label: "Aplicações", value: parsed.stats.applications },
    { label: "Códigos de filtro", value: parsed.stats.codes },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href="/admin/importar" className="text-sm text-muted">‹ Outra planilha</Link>
        <h1 className="font-display text-2xl font-bold">Conferir: {name}</h1>
      </div>
      <div className="grid gap-4 sm:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="rounded-xl border border-line p-4">
            <div className="text-sm text-muted">{c.label}</div>
            <div className="font-display text-2xl font-bold">{c.value.toLocaleString("pt-BR")}</div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl bg-paper p-4">
        <p className="mr-auto">
          <strong>{errors.length}</strong> linha(s) com erro serão ignoradas e <strong>{warnings.length}</strong> aviso(s).
          Confirmar substitui todas as aplicações atuais.
        </p>
        <form action={cancelar}>
          <input type="hidden" name="token" value={token} />
          <button type="submit" className="h-11 rounded-lg border border-line bg-white px-4 font-semibold">Cancelar</button>
        </form>
        <form action={confirmar}>
          <input type="hidden" name="token" value={token} />
          <button type="submit" className="h-11 rounded-lg bg-brand px-5 font-semibold text-white hover:bg-brand-dark">
            Confirmar importação
          </button>
        </form>
      </div>

      {summary.size > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="font-display text-lg font-bold">Problemas por tipo</h2>
          <ul className="flex flex-col gap-1 text-[15px]">
            {[...summary].sort((a, b) => b[1] - a[1]).map(([k, n]) => (
              <li key={k}><strong>{n}×</strong> {k}</li>
            ))}
          </ul>
          <h2 className="mt-4 font-display text-lg font-bold">Linha a linha {parsed.issues.length > 300 && "(primeiras 300)"}</h2>
          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full text-left text-sm">
              <thead className="bg-paper text-muted">
                <tr>
                  <th className="px-3 py-2">Aba</th>
                  <th className="px-3 py-2">Linha</th>
                  <th className="px-3 py-2">Tipo</th>
                  <th className="px-3 py-2">Problema</th>
                </tr>
              </thead>
              <tbody>
                {parsed.issues.slice(0, 300).map((i, idx) => (
                  <tr key={idx} className="border-t border-line">
                    <td className="px-3 py-1.5">{i.sheet}</td>
                    <td className="px-3 py-1.5">{i.row || "–"}</td>
                    <td className={`px-3 py-1.5 font-semibold ${i.level === "erro" ? "text-brand-dark" : "text-muted"}`}>{i.level}</td>
                    <td className="px-3 py-1.5">{i.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
