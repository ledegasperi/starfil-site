import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { imports, users } from "@/db/schema";

export default async function ImportacoesPage({ searchParams }: PageProps<"/admin/importacoes">) {
  const ok = (await searchParams).ok;
  const rows = await db
    .select({ imp: imports, user: users.name })
    .from(imports)
    .leftJoin(users, eq(users.id, imports.userId))
    .orderBy(desc(imports.createdAt))
    .limit(50);
  return (
    <div className="flex flex-col gap-5">
      <h1 className="font-display text-2xl font-bold">Histórico de importações</h1>
      {ok && <p role="status" className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-900">Importação gravada.</p>}
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full text-left text-[15px]">
          <thead className="bg-paper text-sm text-muted">
            <tr>
              <th className="px-4 py-2">Quando</th>
              <th className="px-4 py-2">Arquivo</th>
              <th className="px-4 py-2">Quem</th>
              <th className="px-4 py-2">Tipo</th>
              <th className="px-4 py-2">Resumo</th>
              <th className="px-4 py-2">Avisos</th>
            </tr>
          </thead>
          <tbody className="zebra">
            {rows.map(({ imp, user }) => (
              <tr key={imp.id} className="border-t border-line">
                <td className="px-4 py-2">{imp.createdAt.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}</td>
                <td className="px-4 py-2">{imp.fileName}</td>
                <td className="px-4 py-2">{user ?? "linha de comando"}</td>
                <td className="px-4 py-2">{imp.kind === "equivalencias" ? "Equivalências" : imp.kind === "limpeza" ? "Limpeza" : "Aplicações"}</td>
                <td className="px-4 py-2 text-muted">
                  {imp.kind === "limpeza"
                    ? `${imp.stats.merged ?? 0} veículos juntados, ${imp.stats.empty ?? 0} vazios removidos`
                    : imp.kind === "equivalencias"
                    ? `${imp.stats.products ?? 0} filtros, ${(imp.stats.competitorRefs ?? 0) + (imp.stats.originalRefs ?? 0)} equivalências`
                    : `${imp.stats.vehicles ?? 0} veículos, ${imp.stats.applications ?? 0} aplicações`}
                </td>
                <td className="px-4 py-2">{imp.warnings.length}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
