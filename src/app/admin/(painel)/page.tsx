import Link from "next/link";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { imports } from "@/db/schema";
import { catalogStats } from "@/lib/catalog";

export default async function AdminPage() {
  const [stats, last] = await Promise.all([
    catalogStats(),
    db.select().from(imports).orderBy(desc(imports.createdAt)).limit(1),
  ]);
  const cards = [
    { label: "Filtros", value: stats.products },
    { label: "Veículos", value: stats.vehicles },
    { label: "Aplicações", value: stats.applications },
  ];
  return (
    <div className="flex flex-col gap-8">
      <div className="grid gap-4 sm:grid-cols-3">
        {cards.map((c) => (
          <div key={c.label} className="rounded-xl border border-line p-5">
            <div className="text-sm text-muted">{c.label}</div>
            <div className="font-display text-3xl font-bold">{c.value.toLocaleString("pt-BR")}</div>
          </div>
        ))}
      </div>
      <p className="text-muted">
        {last[0]
          ? `Última importação: ${last[0].fileName}, em ${last[0].createdAt.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}.`
          : "Nenhuma importação ainda."}{" "}
        <Link href="/admin/importar" className="font-semibold text-brand-dark underline">Importar planilha</Link>
      </p>
    </div>
  );
}
