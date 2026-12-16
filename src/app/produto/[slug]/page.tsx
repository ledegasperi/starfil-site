import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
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
    <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-8 sm:px-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <nav aria-label="Trilha" className="text-sm text-muted">
        <Link href="/">Início</Link> ›{" "}
        {product.position ? (
          <Link href={`/catalogo/${POSITION_SLUGS[product.position]}`}>{POSITIONS[product.position]}</Link>
        ) : (
          <Link href="/catalogo">Catálogo</Link>
        )}{" "}
        › <span className="text-ink">{product.code}</span>
      </nav>

      <div className="grid gap-8 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <Gallery images={images} code={product.code} />
        <div className="flex flex-col gap-4">
          <span className="text-sm font-semibold uppercase tracking-wider text-brand-dark">
            {product.position ? POSITIONS[product.position] : "Filtro"}
          </span>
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
                  <a href={`#kit-${k.slug}`} className="font-semibold text-brand-dark underline">{k.code}</a>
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
                  <Link href={`/produto/${k.slug}`} className="font-semibold text-brand-dark underline">{k.code}</Link>
                </span>
              ))}
            </p>
          )}
          {product.description && <p className="text-lg leading-relaxed text-muted">{product.description}</p>}

          <section aria-labelledby="specs" className="mt-2">
            <h2 id="specs" className="mb-2 font-display text-lg font-bold">Especificações</h2>
            {specs.length ? (
              <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-[15px]">
                {specs.map((s) => (
                  <div key={s.id} className="flex justify-between gap-3 border-b border-line py-1.5">
                    <dt className="text-muted">{s.label}</dt>
                    <dd className="font-semibold">{s.value}{s.unit ? ` ${s.unit}` : ""}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="text-muted">Especificações técnicas em breve.</p>
            )}
          </section>
        </div>
      </div>

      {kitParts.length > 0 && (
        <section aria-labelledby="kit" className="flex flex-col gap-6">
          <h2 id="kit" className="font-display text-2xl font-bold">Filtros do kit</h2>
          {kitParts.map((k) => {
            const comp = k.refs.filter((r) => !r.isOriginal && r.brand !== OLD_CODE_BRAND);
            const orig = k.refs.filter((r) => r.isOriginal);
            return (
              <article key={k.id} id={`kit-${k.slug}`} className="flex flex-col gap-3 rounded-2xl border border-line p-5">
                <div className="flex flex-wrap items-baseline gap-3">
                  <span className="text-sm font-semibold uppercase tracking-wider text-brand-dark">
                    {k.role === "primario" ? "Ar primário" : "Ar de segurança"}
                  </span>
                  <Link href={`/produto/${k.slug}`} className="font-display text-2xl font-bold">{k.code}</Link>
                </div>
                {k.specs.length > 0 && (
                  <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-[15px] sm:grid-cols-3">
                    {k.specs.map((s) => (
                      <div key={s.id} className="flex justify-between gap-3 border-b border-line py-1">
                        <dt className="text-muted">{s.label}</dt>
                        <dd className="font-semibold">{s.value}{s.unit ? ` ${s.unit}` : ""}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                {(comp.length > 0 || orig.length > 0) && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    {comp.length > 0 && <RefList title="Equivalências" items={comp} />}
                    {orig.length > 0 && <RefList title="Números originais" items={orig} />}
                  </div>
                )}
              </article>
            );
          })}
        </section>
      )}

      {(competitors.length > 0 || originals.length > 0) && (
        <section aria-labelledby="equiv">
          <h2 id="equiv" className="mb-3 font-display text-2xl font-bold">Equivalências</h2>
          <div className="grid gap-6 sm:grid-cols-2">
            {competitors.length > 0 && (
              <RefList title="Outras marcas" items={competitors} />
            )}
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
        <div className="flex flex-col gap-6">
          {[...byManufacturer].map(([mfr, list]) => (
            <div key={mfr}>
              <h3 className="mb-2 font-semibold">{mfr}</h3>
              <div className="overflow-x-auto rounded-xl border border-line">
                <table className="w-full min-w-[640px] table-fixed text-left text-[15px]">
                  <colgroup><col className="w-[18%]" /><col className="w-[20%]" /><col /><col className="w-[16%]" /><col className="w-[13%]" /></colgroup>
                  <thead className="bg-paper text-sm text-muted">
                    <tr>
                      <th className="px-4 py-2 font-semibold">Modelo</th>
                      <th className="px-4 py-2 font-semibold">Motor</th>
                      <th className="px-4 py-2 font-semibold">Versão</th>
                      <th className="px-4 py-2 font-semibold">Anos</th>
                      <th className="px-4 py-2 font-semibold">Linha</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((a, i) => (
                      <tr key={i} className="border-t border-line align-top">
                        <td className="px-4 py-2 font-medium">{a.model}</td>
                        <td className="px-4 py-2">{a.engine ?? "–"}</td>
                        <td className="px-4 py-2 text-muted">{[a.version, a.fuel].filter(Boolean).join(" · ") || "–"}</td>
                        <td className="whitespace-nowrap px-4 py-2">{formatYearRange(a.yearFrom, a.monthFrom, a.yearTo, a.monthTo)}</td>
                        <td className="px-4 py-2 text-muted">{SEGMENTS[a.segment]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function Gallery({ images, code }: { images: Data["images"]; code: string }) {
  const photos = images.filter((i) => i.kind === "foto");
  const drawing = images.find((i) => i.kind === "desenho");
  if (!photos.length && !drawing) {
    return (
      <div className="flex aspect-[4/3] items-center justify-center rounded-xl bg-paper text-sm text-muted">Foto em breve</div>
    );
  }
  const main = photos[0] ?? drawing!;
  const rest = [...photos.slice(1), ...(drawing && main !== drawing ? [drawing] : [])];
  return (
    <div className="flex flex-col gap-3">
      <a href={`/img/${main.hash}-zoom.webp`} className="block overflow-hidden rounded-xl border border-line bg-white">
        {/* eslint-disable-next-line @next/next/no-img-element -- já otimizada no servidor */}
        <img
          src={`/img/${main.hash}-card.webp`}
          srcSet={`/img/${main.hash}-card.webp 640w, /img/${main.hash}-zoom.webp 1400w`}
          sizes="(min-width: 768px) 45vw, 100vw"
          width={640}
          height={480}
          alt={`Filtro Starfil ${code}`}
          className="aspect-[4/3] w-full object-contain"
        />
      </a>
      {rest.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {rest.map((img) => (
            <li key={img.id}>
              <a href={`/img/${img.hash}-zoom.webp`} className="block overflow-hidden rounded-lg border border-line bg-white">
                {/* eslint-disable-next-line @next/next/no-img-element -- já otimizada no servidor */}
                <img
                  src={`/img/${img.hash}-thumb.webp`}
                  width={96}
                  height={72}
                  loading="lazy"
                  alt={img.kind === "desenho" ? `Desenho técnico do filtro ${code}` : `Filtro Starfil ${code}, foto ${img.sort}`}
                  className="h-[72px] w-24 object-contain"
                />
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function RefList({ title, items }: { title: string; items: Data["refs"] }) {
  return (
    <div className="rounded-xl border border-line">
      <h3 className="border-b border-line px-4 py-2 text-sm font-semibold text-muted">{title}</h3>
      <ul className="divide-y divide-line text-[15px]">
        {items.map((r) => (
          <li key={r.id} className="flex justify-between gap-4 px-4 py-2">
            <span className="text-muted">{r.brand}</span>
            <span className="font-semibold">{r.code}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
