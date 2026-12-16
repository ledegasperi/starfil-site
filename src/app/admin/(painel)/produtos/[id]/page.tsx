import { and, asc, eq, ne } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { applications, crossReferences, manufacturers, products, productSpecs, vehicles } from "@/db/schema";
import { OLD_CODE_BRAND } from "@/lib/codes";
import { formatYearRange, POSITION_ORDER, POSITIONS, SEGMENTS, STATUS_LABELS } from "@/lib/labels";
import {
  adicionarAplicacao,
  excluirProduto,
  removerAplicacao,
  salvarDados,
  salvarEquivalencias,
  salvarEspecificacoes,
} from "../actions";

const LINES = ["Leve", "Pesada", "Industrial e Marítima", "Moto"];
const input = "h-10 rounded-md border border-line bg-white px-3 text-[15px]";
const btn = "h-10 rounded-lg bg-ink px-5 font-semibold text-white hover:bg-brand";
const BLANK_ROWS = 3;

function Field({ label, children, wide = false }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <label className={`flex flex-col gap-1 text-sm text-muted ${wide ? "sm:col-span-2" : ""}`}>
      {label}
      {children}
    </label>
  );
}

function Section({ id, title, children }: { id?: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="flex flex-col gap-4 rounded-xl border border-line p-5">
      <h2 className="font-display text-lg font-bold">{title}</h2>
      {children}
    </section>
  );
}

export default async function EditarProdutoPage({ params, searchParams }: PageProps<"/admin/produtos/[id]">) {
  const id = Number((await params).id);
  const sp = await searchParams;
  if (!Number.isInteger(id)) notFound();
  const [product] = await db.select().from(products).where(eq(products.id, id));
  if (!product) notFound();

  const [specs, refs, apps, brands, makers] = await Promise.all([
    db.select().from(productSpecs).where(eq(productSpecs.productId, id)).orderBy(asc(productSpecs.sort), asc(productSpecs.id)),
    db
      .select()
      .from(crossReferences)
      .where(and(eq(crossReferences.productId, id), ne(crossReferences.brand, OLD_CODE_BRAND)))
      .orderBy(asc(crossReferences.isOriginal), asc(crossReferences.brand), asc(crossReferences.codeNorm)),
    db
      .select({
        id: applications.id,
        position: applications.position,
        segment: vehicles.segment,
        maker: manufacturers.name,
        model: vehicles.model,
        engine: vehicles.engine,
        version: vehicles.version,
        yearFrom: vehicles.yearFrom,
        monthFrom: vehicles.monthFrom,
        yearTo: vehicles.yearTo,
        monthTo: vehicles.monthTo,
      })
      .from(applications)
      .innerJoin(vehicles, eq(vehicles.id, applications.vehicleId))
      .innerJoin(manufacturers, eq(manufacturers.id, vehicles.manufacturerId))
      .where(eq(applications.productId, id))
      .orderBy(asc(manufacturers.name), asc(vehicles.model), asc(vehicles.yearFrom)),
    db.selectDistinct({ brand: crossReferences.brand }).from(crossReferences).orderBy(asc(crossReferences.brand)),
    db.select({ name: manufacturers.name }).from(manufacturers).orderBy(asc(manufacturers.name)),
  ]);

  const ok = typeof sp.ok === "string" ? sp.ok : null;
  const erro = typeof sp.erro === "string" ? sp.erro : null;
  const specRows = [...specs.map((s) => ({ label: s.label, value: s.value, unit: s.unit ?? "" })), ...Array(BLANK_ROWS).fill({ label: "", value: "", unit: "" })];
  const refRows = [
    ...refs.map((r) => ({ brand: r.brand, code: r.code, original: r.isOriginal })),
    ...Array(BLANK_ROWS).fill({ brand: "", code: "", original: false }),
  ];

  return (
    <div className="flex flex-col gap-6">
      <nav className="text-sm text-muted">
        <Link href="/admin/produtos">Produtos</Link> › <span className="text-ink">{product.code}</span>
      </nav>
      <div className="flex flex-wrap items-baseline gap-4">
        <h1 className="font-display text-3xl font-bold">{product.code}</h1>
        <Link href={`/produto/${product.slug}`} target="_blank" className="text-sm">
          Ver no site ↗
        </Link>
        <span className="ml-auto text-sm text-muted">
          Alterado em {product.updatedAt.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}
        </span>
      </div>
      {ok && <p className="rounded-lg border border-green-300 bg-green-50 px-4 py-3 text-green-900">{ok}.</p>}
      {erro && <p className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-red-900">{erro}.</p>}
      <p className="text-sm text-muted">
        As alterações valem na hora no site. Se depois vier uma planilha com este código, a importação pergunta se deve
        sobrescrever: com &quot;Não&quot;, o que foi editado aqui fica como está.
      </p>

      <Section title="Dados">
        <form action={salvarDados} className="grid gap-4 sm:grid-cols-2">
          <input type="hidden" name="id" value={id} />
          <Field label="Código Starfil">
            <input name="code" defaultValue={product.code} required className={input} />
          </Field>
          <Field label="Tipo">
            <select name="position" defaultValue={product.position ?? ""} className={input}>
              <option value="">Sem tipo</option>
              {POSITION_ORDER.map((p) => (
                <option key={p} value={p}>
                  {POSITIONS[p]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Linha">
            <select name="line" defaultValue={product.line ?? ""} className={input}>
              <option value="">Sem linha</option>
              {[...new Set([...LINES, product.line].filter(Boolean))].map((l) => (
                <option key={l} value={l!}>
                  {l}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Situação">
            <select name="status" defaultValue={product.status} className={input}>
              {Object.entries(STATUS_LABELS).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Nome (opcional)" wide>
            <input name="name" defaultValue={product.name ?? ""} className={input} />
          </Field>
          <Field label="Descrição" wide>
            <textarea name="description" defaultValue={product.description ?? ""} rows={3} className={`${input} h-auto py-2`} />
          </Field>
          <Field label="Aplicação em texto (como na ABC)" wide>
            <textarea
              name="applicationSummary"
              defaultValue={product.applicationSummary ?? ""}
              rows={3}
              className={`${input} h-auto py-2`}
            />
          </Field>
          <div>
            <button type="submit" className={btn}>Salvar dados</button>
          </div>
        </form>
      </Section>

      <Section title="Especificações">
        <form action={salvarEspecificacoes} className="flex flex-col gap-3">
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="rows" value={specRows.length} />
          <div className="grid grid-cols-[1fr_1fr_6rem_5rem] gap-2 text-sm text-muted">
            <span>Campo</span>
            <span>Valor</span>
            <span>Unidade</span>
            <span>Remover</span>
            {specRows.map((s, i) => (
              <SpecRow key={i} i={i} {...s} />
            ))}
          </div>
          <p className="text-sm text-muted">Use as linhas vazias para incluir. Ex.: Altura · 100,5 · mm.</p>
          <div>
            <button type="submit" className={btn}>Salvar especificações</button>
          </div>
        </form>
      </Section>

      <Section title="Equivalências e originais">
        <form action={salvarEquivalencias} className="flex flex-col gap-3">
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="rows" value={refRows.length} />
          <datalist id="marcas">
            {brands.map((b) => (
              <option key={b.brand} value={b.brand} />
            ))}
          </datalist>
          <div className="grid grid-cols-[1fr_1fr_5rem_5rem] gap-2 text-sm text-muted">
            <span>Marca ou montadora</span>
            <span>Código</span>
            <span>Original</span>
            <span>Remover</span>
            {refRows.map((r, i) => (
              <RefRow key={i} i={i} {...r} />
            ))}
          </div>
          <p className="text-sm text-muted">
            Marque &quot;Original&quot; para número de montadora (ex.: Volkswagen · 030129620). Sem marcar, é concorrente.
          </p>
          <div>
            <button type="submit" className={btn}>Salvar equivalências</button>
          </div>
        </form>
      </Section>

      <Section id="aplicacoes" title={`Aplicações (${apps.length})`}>
        {apps.length > 0 && (
          <ul className="zebra divide-y divide-line rounded-lg border border-line text-[15px]">
            {apps.map((a) => (
              <li key={a.id} className="flex items-center gap-3 px-3 py-2">
                <span className="min-w-0 flex-1">
                  <b>{a.maker}</b> {a.model} {a.engine} {a.version}{" "}
                  <span className="text-muted">
                    · {formatYearRange(a.yearFrom, a.monthFrom, a.yearTo, a.monthTo)} · {SEGMENTS[a.segment]}
                    {a.position !== product.position && ` · ${POSITIONS[a.position]}`}
                  </span>
                </span>
                <form action={removerAplicacao}>
                  <input type="hidden" name="id" value={id} />
                  <input type="hidden" name="appId" value={a.id} />
                  <button type="submit" className="rounded-md border border-line px-3 py-1 text-sm hover:border-brand hover:text-brand">
                    Remover
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
        <form action={adicionarAplicacao} className="grid gap-3 sm:grid-cols-4">
          <input type="hidden" name="id" value={id} />
          <datalist id="montadoras">
            {makers.map((m) => (
              <option key={m.name} value={m.name} />
            ))}
          </datalist>
          <Field label="Linha do veículo">
            <select name="segment" required className={input}>
              {Object.entries(SEGMENTS).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Montadora">
            <input name="manufacturer" list="montadoras" required className={input} />
          </Field>
          <Field label="Modelo">
            <input name="model" required className={input} />
          </Field>
          <Field label="Motor">
            <input name="engine" className={input} />
          </Field>
          <Field label="Versão / descrição">
            <input name="version" className={input} />
          </Field>
          <Field label="Combustível">
            <input name="fuel" className={input} />
          </Field>
          <Field label="Ano de">
            <input name="yearFrom" inputMode="numeric" placeholder="2010" className={input} />
          </Field>
          <Field label="Ano até (vazio = até hoje)">
            <input name="yearTo" inputMode="numeric" className={input} />
          </Field>
          <Field label="Tipo neste veículo">
            <select name="position" defaultValue={product.position ?? "ar_primario"} className={input}>
              {POSITION_ORDER.map((p) => (
                <option key={p} value={p}>
                  {POSITIONS[p]}
                </option>
              ))}
            </select>
          </Field>
          <div className="flex items-end">
            <button type="submit" className={btn}>Adicionar aplicação</button>
          </div>
        </form>
      </Section>

      <Section id="excluir" title="Excluir produto">
        <p className="text-sm text-muted">
          Apaga o produto com especificações, equivalências, aplicações e fotos. Não dá para desfazer; para voltar, só
          reimportando a planilha. Se o produto saiu de linha, prefira mudar a Situação para &quot;Fora de linha&quot;.
        </p>
        <form action={excluirProduto} className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="id" value={id} />
          <Field label={`Digite ${product.code} para confirmar`}>
            <input name="confirm" autoComplete="off" className={input} />
          </Field>
          <button type="submit" className="h-10 rounded-lg bg-brand px-5 font-semibold text-white hover:opacity-90">
            Excluir {product.code}
          </button>
        </form>
      </Section>
    </div>
  );
}

function SpecRow({ i, label, value, unit }: { i: number; label: string; value: string; unit: string }) {
  return (
    <>
      <input name={`label_${i}`} defaultValue={label} className={input} aria-label="Campo" />
      <input name={`value_${i}`} defaultValue={value} className={input} aria-label="Valor" />
      <input name={`unit_${i}`} defaultValue={unit} className={input} aria-label="Unidade" />
      <input type="checkbox" name={`remove_${i}`} className="size-5 self-center" aria-label="Remover" />
    </>
  );
}

function RefRow({ i, brand, code, original }: { i: number; brand: string; code: string; original: boolean }) {
  return (
    <>
      <input name={`brand_${i}`} defaultValue={brand} list="marcas" className={input} aria-label="Marca" />
      <input name={`code_${i}`} defaultValue={code} className={input} aria-label="Código" />
      <input type="checkbox" name={`original_${i}`} value="1" defaultChecked={original} className="size-5 self-center" aria-label="Original" />
      <input type="checkbox" name={`remove_${i}`} className="size-5 self-center" aria-label="Remover" />
    </>
  );
}
