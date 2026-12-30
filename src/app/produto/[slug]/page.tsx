import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ApplicationsList } from "@/components/applications-list";
import { ProductGallery } from "@/components/product-gallery";
import { getProductBySlug } from "@/lib/catalog";
import { OLD_CODE_BRAND } from "@/lib/codes";
import { formatYearRange, POSITION_SLUGS, POSITIONS, SEGMENTS, STATUS_LABELS } from "@/lib/labels";

export const revalidate = 300;

type Data = NonNullable<Awaited<ReturnType<typeof getProductBySlug>>>;

function productTitle(d: Data) {
  const type = d.product.position ? POSITIONS[d.product.position] : "Filtro";
  return `${type} Starfil ${d.product.code}`;
}

export async function generateMetadata({ params }: PageProps<"/produto/[slug]">): Promise<Metadata> {
  const d = await getProductBySlug((await params).slug);
  if (!d) return {};
  const brands = [...new Set(d.applications.map((a) => a.manufacturer))].slice(0, 4).join(", ");
  const ref = d.refs.find((r) => !r.isOriginal);
  const title = [productTitle(d), ref && `equivale a ${ref.brand} ${ref.code}`, brands].filter(Boolean).join(" – ");
  return {
    title: { absolute: title },
    description: `${productTitle(d)}: especificações, equivalências e ${d.applications.length} aplicações${brands ? ` em ${brands}` : ""}.`,
    alternates: { canonical: `/produto/${d.product.slug}` },
  };
}

export default async function ProdutoPage({ params }: PageProps<"/produto/[slug]">) {
  const d = await getProductBySlug((await params).slug);
  if (!d) notFound();
  const { product, specs, refs, images, applications, replacement, kitParts, kits } = d;

  const byManufacturer = new Map<string, typeof applications>();
  for (const a of applications) {
    const list = byManufacturer.get(a.manufacturer) ?? [];
    list.push(a);
    byManufacturer.set(a.manufacturer, list);
  }
  // O código do site antigo continua na busca, mas não aparece como equivalência.
  const competitors = refs.filter((r) => !r.isOriginal && r.brand !== OLD_CODE_BRAND);
  const originals = refs.filter((r) => r.isOriginal);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: productTitle(d),
    sku: product.code,
    mpn: product.code,
    brand: { "@type": "Brand", name: "Starfil" },
    category: product.position ? POSITIONS[product.position] : undefined,
    additionalProperty: specs.map((s) => ({ "@type": "PropertyValue", name: s.label, value: s.value, unitText: s.unit ?? undefined })),
  };

  return (
    <>
      <PageHeader
        compact
        trail={[
          product.position
            ? { label: POSITIONS[product.position], href: `/catalogo/${POSITION_SLUGS[product.position]}` }
            : { label: "Produtos", href: "/catalogo" },
          { label: product.code },
        ]}
      />
      <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-8 sm:px-6">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

        <div className="grid gap-8 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          <Gallery images={images} code={product.code} />
          <div className="flex flex-col gap-4">
            <span className="text-sm font-semibold uppercase tracking-wider text-brand-dark">{product.position ? POSITIONS[product.position] : "Filtro"}</span>
            <h1 className="font-display text-4xl font-extrabold sm:text-5xl">{product.code}</h1>
            {product.status !== "ativo" && (
              <span className="self-start rounded bg-accent px-2 py-1 text-xs font-semibold uppercase tracking-wider text-ink">
                {STATUS_LABELS[product.status]}
              </span>
            )}
            {replacement && (
              <p>
                Substituído por{" "}
                <Link href={`/produto/${replacement.slug}`} className="font-semibold text-brand-dark underline">
                  {replacement.code}
                </Link>
              </p>
            )}
            {product.line && <p className="text-sm text-muted">Linha {product.line}</p>}
            {kitParts.length > 0 && (
              <p className="text-lg">
                Kit com {kitParts.length} filtros, vendido como item único:{" "}
                {kitParts.map((k, i) => (
                  <span key={k.id}>
                    {i > 0 && " + "}
                    <a href={`#kit-${k.slug}`} className="font-semibold text-brand-dark underline">
                      {k.code}
                    </a>
                  </span>
                ))}
              </p>
            )}
            {kits.length > 0 && (
              <p>
                Também vendido no{" "}
                {kits.map((k, i) => (
                  <span key={k.slug}>
                    {i > 0 && ", "}
                    <Link href={`/produto/${k.slug}`} className="font-semibold text-brand-dark underline">
                      {k.code}
                    </Link>
                  </span>
                ))}
              </p>
            )}
            {product.description && <p className="text-lg leading-relaxed text-muted">{product.description}</p>}

            {/* Kit: as especificações ficam no quadro de cada filtro do kit */}
            {(kitParts.length === 0 || specs.length > 0) && (
              <section aria-labelledby="specs" className="mt-2">
                <h2 id="specs" className="mb-2 font-display text-lg font-bold">
                  Especificações
                </h2>
                {specs.length ? (
                  <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-[15px]">
                    {specs.map((s) => (
                      <div key={s.id} className="flex justify-between gap-3 border-b border-line py-1.5">
                        <dt className="text-muted">{s.label}</dt>
                        <dd className="font-semibold">
                          {s.value}
                          {s.unit ? ` ${s.unit}` : ""}
                        </dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <p className="text-muted">Especificações técnicas em breve.</p>
                )}
              </section>
            )}
          </div>
        </div>

        {kitParts.length > 0 && (
          <section aria-labelledby="kit" className="flex flex-col gap-3">
            <h2 id="kit" className="font-display text-2xl font-bold">
              Filtros do kit
            </h2>
            {kitParts.map((k) => {
              const comp = k.refs.filter((r) => !r.isOriginal && r.brand !== OLD_CODE_BRAND);
              const orig = k.refs.filter((r) => r.isOriginal);
              return (
                <details key={k.id} id={`kit-${k.slug}`} className="group rounded-2xl border border-line">
                  <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 px-5 py-4 [&::-webkit-details-marker]:hidden">
                    <span className="font-display text-2xl font-bold">{k.code}</span>
                    <span className="text-sm font-semibold uppercase tracking-wider text-brand-dark">
                      {k.role === "primario" ? "Ar primário" : "Ar de segurança"}
                    </span>
                    <span className="text-sm text-muted">
                      {[
                        k.specs.length ? `${k.specs.length} especificaç${k.specs.length === 1 ? "ão" : "ões"}` : null,
                        comp.length ? `${comp.length} equivalência${comp.length === 1 ? "" : "s"}` : null,
                        orig.length ? `${orig.length} ${orig.length === 1 ? "original" : "originais"}` : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                    <span className="ml-auto flex items-center gap-2 text-sm font-semibold text-muted group-hover:text-ink">
                      <span className="group-open:hidden">Ver detalhes</span>
                      <span className="hidden group-open:inline">Recolher</span>
                      <span aria-hidden className="transition-transform group-open:rotate-180">
                        ▾
                      </span>
                    </span>
                  </summary>
                  <div className="flex flex-col gap-3 border-t border-line px-5 py-4">
                    {k.specs.length > 0 && (
                      <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-[15px] sm:grid-cols-3">
                        {k.specs.map((s) => (
                          <div key={s.id} className="flex justify-between gap-3 border-b border-line py-1">
                            <dt className="text-muted">{s.label}</dt>
                            <dd className="font-semibold">
                              {s.value}
                              {s.unit ? ` ${s.unit}` : ""}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    )}
                    {(comp.length > 0 || orig.length > 0) && (
                      <div className="grid gap-4 sm:grid-cols-2">
                        {comp.length > 0 && <RefList title="Equivalências" items={comp} collapsible={false} />}
                        {orig.length > 0 && <RefList title="Números originais" items={orig} collapsible={false} />}
                      </div>
                    )}
                    <Link href={`/produto/${k.slug}`} className="self-start text-sm font-semibold text-brand-dark underline">
                      Abrir a página do {k.code}
                    </Link>
                  </div>
                </details>
              );
            })}
          </section>
        )}

        {(competitors.length > 0 || originals.length > 0) && (
          <section aria-labelledby="equiv">
            <h2 id="equiv" className="mb-3 font-display text-2xl font-bold">
              Equivalências
            </h2>
            <div className="grid items-start gap-6 sm:grid-cols-2">
              {competitors.length > 0 && <RefList title="Outras marcas" items={competitors} />}
              {originals.length > 0 && <RefList title="Números originais" items={originals} />}
            </div>
          </section>
        )}

        <section aria-labelledby="apps">
          <h2 id="apps" className="mb-3 font-display text-2xl font-bold">
            Aplicações {applications.length > 0 && <span className="text-base font-normal text-muted">({applications.length})</span>}
          </h2>
          {applications.length === 0 &&
            (product.applicationSummary ? (
              <p className="max-w-3xl leading-relaxed">{product.applicationSummary}</p>
            ) : (
              <p className="text-muted">Nenhuma aplicação cadastrada.</p>
            ))}
          {applications.length > 0 && (
            <ApplicationsList
              position={product.position}
              groups={[...byManufacturer].map(([manufacturer, list]) => ({
                manufacturer,
                rows: list.map((a) => ({
                  model: a.model,
                  engine: a.engine,
                  version: [a.version, a.fuel].filter(Boolean).join(" · "),
                  years: formatYearRange(a.yearFrom, a.monthFrom, a.yearTo, a.monthTo),
                  segment: SEGMENTS[a.segment],
                  filters: [
                    { code: product.code, slug: product.slug, position: a.position, image: null, current: true },
                    ...(a.others ?? []).map((o) => ({ code: o.code, slug: o.slug, position: o.position, image: o.image })),
                  ],
                })),
              }))}
            />
          )}
        </section>
      </div>
    </>
  );
}

function Gallery({ images, code }: { images: Data["images"]; code: string }) {
  const photos = images.filter((i) => i.kind === "foto");
  const drawing = images.find((i) => i.kind === "desenho");
  if (!photos.length && !drawing) {
    return <div className="flex aspect-[4/3] items-center justify-center rounded-xl bg-paper text-sm text-muted">Foto em breve</div>;
  }
  const ordered = [...photos, ...(drawing ? [drawing] : [])];
  return (
    <ProductGallery
      images={ordered.map((img, i) => ({
        id: img.id,
        hash: img.hash,
        alt: img.kind === "desenho" ? `Desenho técnico do filtro ${code}` : `Filtro Starfil ${code}${i ? `, foto ${i + 1}` : ""}`,
        label: img.kind === "desenho" ? "Desenho técnico" : `Foto ${i + 1}`,
      }))}
    />
  );
}

/** Lista de equivalências: aberta, com opção de recolher (fora do kit, que já é recolhível). */
function RefList({ title, items, collapsible = true }: { title: string; items: Data["refs"]; collapsible?: boolean }) {
  const list = (
    <ul className="zebra divide-y divide-line border-t border-line text-[15px]">
      {items.map((r) => (
        <li key={r.id} className="flex justify-between gap-4 px-4 py-2">
          <span className="text-muted">{r.brand}</span>
          <span className="font-semibold">{r.code}</span>
        </li>
      ))}
    </ul>
  );
  if (!collapsible) {
    return (
      <div className="rounded-xl border border-line">
        <h3 className="px-4 py-2 text-sm font-semibold text-muted">{title}</h3>
        {list}
      </div>
    );
  }
  return (
    <details open className="group rounded-xl border border-line">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 font-semibold [&::-webkit-details-marker]:hidden">
        <h3>
          {title} <span className="font-normal text-muted">({items.length})</span>
        </h3>
        <span aria-hidden className="ml-auto text-muted transition-transform group-open:rotate-180">
          ▾
        </span>
      </summary>
      {list}
    </details>
  );
}
