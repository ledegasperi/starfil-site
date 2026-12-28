import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { applyEquivalenceImport, applyLegacyImport, applyProductSheets, compareLegacy, existingSummary } from "@/lib/import/apply";
import { isEquivalenceSheet, parseEquivalenceWorkbook } from "@/lib/import/equivalences";
import { parseLegacyWorkbook } from "@/lib/import/legacy";
import { isBaseGeralSheet, parseBaseGeral } from "@/lib/import/base-geral";
import { hasProductSheets, isSpecsBaseSheet, parseProductSheets, parseSpecsBase } from "@/lib/import/products-sheet";
import { discardPendingUpload, readPendingUpload } from "@/lib/import/uploads";
import { readWorkbook } from "@/lib/import/xlsx";

// A base geral tem 23 mil linhas: a gravação pode passar de 1 minuto no servidor
export const maxDuration = 300;

async function parse(token: string) {
  const up = await readPendingUpload(token);
  if (!up) return null;
  const sheets = await readWorkbook(up.data);
  if (sheets.some(isBaseGeralSheet)) {
    const parsed = parseBaseGeral(sheets);
    const st = parsed.stats;
    const issues = [
      ...(st.rowsWithoutCode
        ? [{ sheet: "", row: 0, level: "aviso" as const, message: `${st.rowsWithoutCode} linhas sem código Starfil (${st.eansWithoutCode} EANs diferentes) ficaram de fora` }]
        : []),
      ...parsed.issues,
    ];
    return {
      name: up.name,
      parsed: { issues },
      kind: "base_geral" as const,
      cards: [
        { label: "Filtros", value: st.codes },
        { label: "Veículos", value: st.vehicles },
        { label: "Aplicações", value: st.applications },
        { label: "Equivalências de marcas", value: st.competitorRefs },
        { label: "Números originais", value: st.originalRefs },
        { label: "Códigos com * (tirado)", value: st.starsRemoved },
        { label: "Linhas sem código Starfil", value: st.rowsWithoutCode },
      ],
      codes: parsed.equiv.products.map((p) => p.code),
      apply: async (userId: number, overwrite: boolean) => {
        // Equivalências somam às da base ABC (as marcas das duas bases se completam)
        const first = await applyEquivalenceImport(parsed.equiv, { fileName: up.name, userId, overwrite: false });
        await applyLegacyImport(parsed.legacy, { fileName: up.name, userId, mode: overwrite ? "merge" : "add" });
        return first;
      },
    };
  }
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
      codes: parsed.products.map((p) => p.code),
      apply: (userId: number, overwrite: boolean) => applyEquivalenceImport(parsed, { fileName: up.name, userId, overwrite }),
    };
  }
  const legacy = parseLegacyWorkbook(sheets, { fileName: up.name });
  const prod = sheets.some(isSpecsBaseSheet) ? parseSpecsBase(sheets) : hasProductSheets(sheets) ? parseProductSheets(sheets) : null;
  const hasApps = legacy.stats.vehicles > 0;
  const hasProd = !!prod && prod.products.length + prod.specs.length > 0;
  // Abas que outra parte da importação lê não são "ignoradas"
  const legacyIssues = legacy.issues.filter((i) => !(i.row === 0 && /^(LEIA|PRODUTOS|ESPECIFICA)/i.test(i.sheet)));
  const issues = [...(hasApps || !hasProd ? legacyIssues : []), ...(prod?.issues ?? [])];
  // Confronto com o que já está no site (veículo a veículo)
  const cmp = hasApps ? await compareLegacy(legacy) : null;
  const cards = [
    ...(hasApps || !hasProd
      ? [
          { label: "Veículos na planilha", value: legacy.stats.vehicles },
          { label: "Aplicações", value: legacy.stats.applications },
          { label: "Códigos nas aplicações", value: legacy.stats.codes },
        ]
      : []),
    ...(cmp
      ? [
          { label: "Veículos que já estão no site", value: cmp.matched },
          { label: "… iguais ao site", value: cmp.same },
          { label: "… com filtros a acrescentar", value: cmp.adds },
          { label: "… com código diferente no mesmo tipo", value: cmp.conflicts },
          { label: "… com menos filtros que o site", value: cmp.fewer },
          { label: "Veículos novos", value: cmp.newVehicles },
          { label: "Códigos que ainda não existem", value: cmp.newCodes.length },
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
    newCodes: cmp?.newCodes ?? [],
    cards,
    codes: [
      ...(hasApps ? legacy.vehicles.flatMap((v) => v.filters.map((f) => f.code)) : []),
      ...(hasProd ? [...prod!.products, ...prod!.specs, ...prod!.refs].map((x) => x.code) : []),
    ],
    apply: async (userId: number, overwrite: boolean) => {
      let first: { importId: number } | null = null;
      // Veículo a veículo: nunca apaga as aplicações de um filtro em outros veículos
      if (hasApps || !hasProd) first = await applyLegacyImport(legacy, { fileName: up.name, userId, mode: overwrite ? "update" : "add" });
      if (hasProd) {
        const r = await applyProductSheets(prod!, { fileName: up.name, userId, overwrite });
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
  // Sem itens já existentes a pergunta não aparece e não há o que sobrescrever
  const result = await r.apply(user.id, formData.get("sobrescrever") !== "nao");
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
  const ex = await existingSummary(r.codes);
  const existingWhat = [
    (kind === "aplicacoes" || kind === "base_geral") && ex.withApplications > 0 && `${ex.withApplications} com aplicações`,
    kind === "equivalencias" && ex.withRefs > 0 && `${ex.withRefs} com equivalências`,
    hasProd && ex.withSpecs > 0 && `${ex.withSpecs} com especificações`,
  ].filter(Boolean);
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
          {kind === "base_geral"
            ? "Base de dados geral: aplicações, equivalências e originais"
            : kind === "equivalencias"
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
          {ex.existing > 0
            ? ` ${ex.existing} dos ${ex.total} códigos da planilha já existem no site${existingWhat.length ? ` (${existingWhat.join(", ")})` : ""}.`
            : ` Todos os ${ex.total} códigos são novos.`}
        </p>
        <form action={cancelar}>
          <input type="hidden" name="token" value={token} />
          <button type="submit" className="h-11 rounded-lg border border-line bg-white px-4 font-semibold">Cancelar</button>
        </form>
        <form action={confirmar} className="flex flex-wrap items-center gap-3">
          <input type="hidden" name="token" value={token} />
          {ex.existing > 0 && (
            <fieldset className="flex flex-col gap-1 text-[15px]">
              <legend className="mb-1 font-semibold">Sobrescrever os dados dos {ex.existing} itens que já existem?</legend>
              <label className="flex items-start gap-2">
                <input type="radio" name="sobrescrever" value="sim" required className="mt-1" />
                <span>
                  <b>Sim</b>: a planilha vale.{" "}
                  {kind === "aplicacoes" &&
                    "Nos veículos que já estão no site, os códigos da planilha substituem os do site nos tipos de filtro que a linha preenche; os tipos que ela deixa vazios ficam como estão. "}
                  {kind === "base_geral" && "As aplicações desses filtros são trocadas pelas da planilha. "}
                  {kind === "base_geral" && "Equivalências e originais desta base somam aos que já existem. "}
                  {kind === "equivalencias" && "As equivalências desses filtros são trocadas pelas da planilha. "}
                  {hasProd && "Campos e especificações preenchidos substituem os atuais; “-” apaga. "}
                </span>
              </label>
              <label className="flex items-start gap-2">
                <input type="radio" name="sobrescrever" value="nao" required className="mt-1" />
                <span>
                  <b>Não</b>: mantém o que já existe e só adiciona o que é novo (aplicações, equivalências e campos vazios).
                  {kind === "aplicacoes" && " Os veículos que já existem só ganham os filtros que ainda não têm."}
                </span>
              </label>
            </fieldset>
          )}
          <button type="submit" className="h-11 rounded-lg bg-brand px-5 font-semibold text-white hover:bg-brand-dark">
            Confirmar importação
          </button>
        </form>
      </div>

      {"newCodes" in r && r.newCodes && r.newCodes.length > 0 && (
        <p className="rounded-xl border border-line p-4 text-[15px]">
          <b>Códigos que ainda não existem no site</b> (serão criados sem foto, equivalências ou medidas): {r.newCodes.join(", ")}
        </p>
      )}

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
              <tbody className="zebra">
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
