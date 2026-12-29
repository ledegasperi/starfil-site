import Link from "next/link";

export type Crumb = { label: string; href?: string };

/**
 * Faixa azul de título das páginas internas: trilha (Início › …), título e o
 * botão de voltar para o início. `compact` é a versão baixa (página do produto).
 */
export function PageHeader({
  title,
  trail = [],
  children,
  compact = false,
}: {
  title?: React.ReactNode;
  trail?: Crumb[];
  children?: React.ReactNode;
  compact?: boolean;
}) {
  return (
    <section className="bg-[#20294d] text-white">
      <div className={`mx-auto flex max-w-6xl flex-col gap-2 px-4 sm:px-6 ${compact ? "py-3" : "pb-[27px] pt-5"}`}>
        <div className="flex items-center justify-between gap-4">
          <nav aria-label="Trilha" className="flex flex-wrap items-center gap-x-1.5 text-sm text-[#B9C0DA]">
            <Link href="/" className="text-[#B9C0DA] no-underline hover:text-white">
              Início
            </Link>
            {trail.map((c, i) => (
              <span key={i} className="flex items-center gap-1.5">
                <span aria-hidden>›</span>
                {c.href ? (
                  <Link href={c.href} className="text-[#B9C0DA] no-underline hover:text-white">
                    {c.label}
                  </Link>
                ) : (
                  <span className="text-white">{c.label}</span>
                )}
              </span>
            ))}
          </nav>
          <Link
            href="/"
            className="hidden shrink-0 items-center gap-1.5 rounded-lg border border-white/30 px-3 py-1 text-sm font-semibold text-white no-underline hover:border-accent hover:text-accent sm:inline-flex"
          >
            <span aria-hidden>←</span> Voltar para o início
          </Link>
        </div>
        {title && <h1 className="font-display text-xl font-extrabold sm:text-2xl">{title}</h1>}
        {children}
      </div>
    </section>
  );
}
