import type { Metadata } from "next";
import { BackHome } from "@/components/back-home";
import { PhotoHover } from "@/components/photo-hover";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ProductChip } from "@/components/product-chip";
import { SearchBox } from "@/components/search-box";
import { searchApplicationText, searchCode } from "@/lib/catalog";
import { suggest } from "@/lib/suggest";
import { splitCodes } from "@/lib/codes";
import { POSITION_ORDER, POSITIONS } from "@/lib/labels";

export const metadata: Metadata = { title: "Busca", robots: { index: false } };

export default async function BuscaPage({ searchParams }: PageProps<"/busca">) {
  const raw = (await searchParams).q;
  const q = (Array.isArray(raw) ? raw[0] : raw)?.trim() ?? "";
  const codes = splitCodes(q).slice(0, 50);

  if (codes.length > 1) {
    const results = await Promise.all(codes.map(async (c) => ({ input: c, hits: await searchCode(c, 5) })));
    return (
      <Shell q={q}>
        <h1 className="font-display text-2xl font-bold">Correspondência de {codes.length} códigos</h1>
        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full text-left text-[15px]">
            <thead className="bg-paper text-sm text-muted">
              <tr>
                <th className="px-4 py-3 font-semibold">Código buscado</th>
                <th className="px-4 py-3 font-semibold">Encontrado em</th>
                <th className="px-4 py-3 font-semibold">Starfil</th>
              </tr>
            </thead>
            <tbody className="zebra">
              {results.map(({ input, hits }) => {
                const exact = hits.filter((h) => h.exact);
                return (
                  <tr key={input} className="border-t border-line align-top">
                    <td className="px-4 py-3 font-semibold">{input}</td>
                    <td className="px-4 py-3 text-muted">
                      {exact.length ? (exact[0].matchedBrand ?? "Starfil") : hits.length ? "Parecidos" : "Não encontrado"}
                    </td>
                    <td className="flex flex-wrap gap-2 px-4 py-3">
                      {(exact.length ? exact : hits.slice(0, 3)).map((h) => (
                        <ProductChip key={h.productId} code={h.code} slug={h.slug} status={h.status} />
                      ))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Shell>
    );
  }

  const [hits, textHits, related] = q
    ? await Promise.all([searchCode(q), searchApplicationText(q, 200), suggest(q)])
    : [[], [], []];
  // Montadoras, veículos e marcas que batem com o texto ("Scania" → Scania e seus modelos)
  const links = related.filter((s) => s.group === "Montadoras" || s.group === "Veículos" || s.group === "Marcas");
  // Um código de concorrente costuma valer para o filtro e para o kit dele
  // (FRP3902 e FRP3902/KIT): nesse caso o filtro avulso é o resultado.
  const exactAll = hits.filter((h) => h.exact);
  const exactCodes = new Set(exactAll.map((h) => h.code.toUpperCase()));
  const exact = exactAll.filter((h) => !/\/KIT$/i.test(h.code) || !exactCodes.has(h.code.toUpperCase().replace(/\/KIT$/, "")));
  // Código exato abre direto o produto. O código Starfil tem prioridade sobre
  // um código de concorrente igual; se um código de concorrente corresponde a
  // vários filtros Starfil, mostra só esses para a pessoa escolher.
  const exactStarfil = exact.filter((h) => !h.matchedBrand);
  // Todo código de filtro tem número: "Scania" ou "Wega" nunca abrem um produto direto.
  const looksLikeCode = /\d/.test(q);
  if (looksLikeCode && exactStarfil.length === 1) redirect(`/produto/${exactStarfil[0].slug}`);
  if (looksLikeCode && exact.length === 1) redirect(`/produto/${exact[0].slug}`);
  // Um texto como "C3 1.2" vira o código "C312" e acha códigos parecidos sem sentido:
  // quando o texto de aplicação acha algo, mostra só os códigos que casaram de verdade.
  // Com correspondência exata, mostra só ela; os parecidos (pg_trgm) só aparecem quando não há exata.
  const codeHits = exact.length ? exact : textHits.length ? hits.filter((h) => h.partial) : hits;
  const found = codeHits.length + textHits.length + links.length > 0;

  return (
    <Shell q={q}>
      <h1 className="font-display text-2xl font-bold">
        {!q
          ? "Busca por código"
          : exact.length > 1
            ? `${new Set(exact.map((h) => h.matchedBrand)).size === 1 ? `${exact[0].matchedCode}${exact[0].matchedBrand ? ` (${exact[0].matchedBrand})` : ""}` : `“${q}”`} corresponde a ${exact.length} filtros Starfil`
            : found
              ? `Resultados para “${q}”`
              : `Nada encontrado para “${q}”`}
      </h1>
      {q && !found && (
        <p className="text-muted">
          Confira o código ou <Link href="/veiculos" className="text-brand-dark underline">busque pelo veículo</Link>.
        </p>
      )}
      {links.length > 0 && exact.length === 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="font-display text-lg font-bold">Montadoras e veículos</h2>
          <ul className="flex flex-wrap gap-2">
            {links.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="flex flex-col rounded-lg border border-line px-3 py-2 no-underline hover:border-brand">
                  <span className="font-semibold">{l.label}</span>
                  {l.detail && <span className="text-xs text-muted">{l.detail}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {exact.length > 1 && <p className="text-muted">Confira a aplicação de cada um para escolher o certo.</p>}
      {exact.length === 0 && codeHits.length > 0 && (
        <p className="text-muted">Nenhum código exatamente igual. Estes são parecidos:</p>
      )}
      <ul className="grid gap-3 sm:grid-cols-2">
        {codeHits.map((h) => (
          <li key={h.productId}>
            <Link href={`/produto/${h.slug}`} className="flex flex-col gap-1 rounded-xl border border-line p-4 no-underline hover:border-brand">
              <span className="text-xs font-semibold uppercase tracking-wider text-brand-dark">
                {h.position ? POSITIONS[h.position] : "Filtro"}
              </span>
              <span className="font-display text-xl font-bold">{h.code}</span>
              {h.matchedBrand && (
                <span className="text-sm text-muted">
                  Equivale a {h.matchedCode} ({h.matchedBrand})
                </span>
              )}
              {exact.length > 1 && h.summary && <span className="line-clamp-2 text-sm">{h.summary}</span>}
            </Link>
          </li>
        ))}
      </ul>
      {textHits.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="font-display text-lg font-bold">
            Filtros com aplicação em “{q}” <span className="text-base font-normal text-muted">({textHits.length})</span>
          </h2>
          {[...POSITION_ORDER, null].map((pos) => {
            const items = textHits.filter((h) => h.position === pos);
            if (!items.length) return null;
            return (
              <details key={pos ?? "outros"} className="group rounded-xl border border-line">
                <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
                  <span className="font-semibold text-brand">{pos ? POSITIONS[pos] : "Outros"}</span>
                  <span className="text-muted">({items.length})</span>
                  <span className="ml-auto flex items-center gap-2 text-sm font-semibold text-muted group-hover:text-ink">
                    <span className="group-open:hidden">Ver filtros</span>
                    <span className="hidden group-open:inline">Recolher</span>
                    <span aria-hidden className="transition-transform group-open:rotate-180">▾</span>
                  </span>
                </summary>
                <ul className="zebra divide-y divide-line border-t border-line">
                  {items.map((h) => (
                    <li key={h.productId}>
                      <Link
                        href={`/produto/${h.slug}`}
                        className="flex items-baseline gap-4 px-4 py-2.5 no-underline hover:bg-paper"
                      >
                        <PhotoHover image={h.image} className="w-28 shrink-0 font-display text-[17px] font-bold">
                          {h.code}
                        </PhotoHover>
                        <span className="min-w-0 truncate text-sm text-muted">{h.vehicle ?? h.summary}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            );
          })}
        </section>
      )}
    </Shell>
  );
}

function Shell({ q, children }: { q: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6">
      <BackHome />
      <SearchBox compact defaultValue={q} />
      {children}
    </div>
  );
}
