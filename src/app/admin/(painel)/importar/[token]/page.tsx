import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { applyEquivalenceImport, applyLegacyImport, applyProductSheets, type LegacyMode } from "@/lib/import/apply";
import { isEquivalenceSheet, parseEquivalenceWorkbook } from "@/lib/import/equivalences";
import { parseLegacyWorkbook } from "@/lib/import/legacy";
import { hasProductSheets, parseProductSheets } from "@/lib/import/products-sheet";
import { discardPendingUpload, readPendingUpload } from "@/lib/import/uploads";
import { readWorkbook } from "@/lib/import/xlsx";
import { db } from "@/db";
import { vehicles } from "@/db/schema";
import { count } from "drizzle-orm";

async function parse(token: string) {
  const up = await readPendingUpload(token);
  if (!up) return null;
  const sheets = await readWorkbook(up.data);
  if (sheets.some(isEquivalenceSheet)) {
    const parsed = parseEquivalenceWorkbook(sheets);
    return {
      name: up.name,
      parsed,
      kind: "equivalencias" as const,
      cards: [
        { label: "Filtros", value: parsed.stats.products },
        { label: "Equivalências de marcas", value: parsed.stats.competitorRefs },
        { label: "Números originais", value: parsed.stats.originalRefs },
        { label: "Marcas", value: parsed.stats.brands },
      ],
      apply: (userId: number) => applyEquivalenceImport(parsed, { fileName: up.name, userId }),
    };
  }
  const legacy = parseLegacyWorkbook(sheets);
  const prod = hasProductSheets(sheets) ? parseProductSheets(sheets) : null;
  const hasApps = legacy.stats.vehicles > 0;
  const hasProd = !!prod && prod.products.length + prod.specs.length > 0;
  // Abas que outra parte da importação lê não são "ignoradas"
  const legacyIssues = legacy.issues.filter((i) => !(i.row === 0 && /^(LEIA|PRODUTOS|ESPECIFICA)/i.test(i.sheet)));
  const issues = [...(hasApps || !hasProd ? legacyIssues : []), ...(prod?.issues ?? [])];
  const cards = [
    ...(hasApps || !hasProd
      ? [
          { label: "Veículos", value: legacy.stats.vehicles },
          { label: "Aplicações", value: legacy.stats.applications },
          { label: "Códigos nas aplicações", value: legacy.stats.codes },
        ]
      : []),
    ...(hasProd
      ? [
          { label: "Produtos (aba PRODUTOS)", value: prod!.stats.products },
          { label: "Produtos com especificações", value: prod!.stats.specProducts },
          { label: "Valores de especificação", value: prod!.stats.specValues },
        ].filter((c) => c.value > 0)
      : []),
  ];
  return {
    name: up.name,
    parsed: { issues },
    kind: hasApps || !hasProd ? ("aplicacoes" as const) : ("produtos" as const),
    hasProd,
    vehicleCount: legacy.stats.vehicles,
    cards,
    apply: async (userId: number, mode: LegacyMode) => {
      let first: { importId: number } | null = null;
      if (hasApps || !hasProd) first = await applyLegacyImport(legacy, { fileName: up.name, userId, mode });
      if (hasProd) {
        const r = await applyProductSheets(prod!, { fileName: up.name, userId });
        first ??= r;
      }
      return first!;
    },
  };
}

async function confirmar(formData: FormData) {
  "use server";
  const user = await requireUser();
  const token = String(formData.get("token"));
  const r = await parse(token);
  if (!r) redirect("/admin/importar?erro=expirou");
  const result = await r.apply(user.id, formData.get("modo") === "merge" ? "merge" : "replace");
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
  const { parsed, name, cards, kind } = r;
  const hasProd = "hasProd" in r && r.hasProd;
  // Planilha bem menor que o catálogo atual: provavelmente é um complemento
  const [{ n: currentVehicles }] = await db.select({ n: count() }).from(vehicles);
  const small = "vehicleCount" in r && kind === "aplicacoes" && r.vehicleCount < currentVehicles / 2;
  const errors = parsed.issues.filter((i) => i.level === "erro");
  const warnings = parsed.issues.filter((i) => i.level === "aviso");
  const summary = new Map<string, number>();
  for (const i of parsed.issues) {
    const k = i.message.replace(/"[^"]*"/g, "“…”").replace(/\d{2}\/\d{4}/g, "…").replace(/\d{4}/g, "…");
    summary.set(k, (summary.get(k) ?? 0) + 1);
  }
  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href="/admin/importar" className="text-sm text-muted">‹ Outra planilha</Link>
        <h1 className="font-display text-2xl font-bold">Conferir: {name}</h1>
        <p className="text-muted">
          {kind === "equivalencias"
            ? "Base de equivalências e números originais"
            : [kind === "aplicacoes" && "Aplicações por veículo", hasProd && "Produtos e especificações"].filter(Boolean).join(" + ")}
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-4">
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
          {kind === "aplicacoes" && " Escolha abaixo se a planilha é o catálogo inteiro ou só um complemento."}
          {kind === "equivalencias" && " Confirmar cria ou atualiza os filtros e substitui as equivalências de cada filtro da planilha."}
          {hasProd && " Produtos e especificações: só os campos preenchidos mudam; “-” apaga o valor."}
        </p>
        <form action={cancelar}>
          <input type="hidden" name="token" value={token} />
          <button type="submit" className="h-11 rounded-lg border border-line bg-white px-4 font-semibold">Cancelar</button>
        </form>
        <form action={confirmar} className="flex flex-wrap items-center gap-3">
          <input type="hidden" name="token" value={token} />
          {kind === "aplicacoes" && (
            <fieldset className="flex flex-col gap-1 text-[15px]">
              <label className="flex items-center gap-2">
                <input type="radio" name="modo" value="replace" defaultChecked={!small} />
                Catálogo inteiro: substitui todas as aplicações
              </label>
              {small && (
                <span className="text-sm font-semibold text-brand-dark">
                  Esta planilha tem {"vehicleCount" in r ? r.vehicleCount : 0} veículos e o site tem {currentVehicles}: marcamos “Complemento” para não apagar os outros.
                </span>
              )}
              <label className="flex items-center gap-2">
                <input type="radio" name="modo" value="merge" defaultChecked={small} />
                Complemento: só os filtros desta planilha
              </label>
            </fieldset>
          )}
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
