import Link from "next/link";

/** Botão de volta para a home, no topo das telas de busca e catálogo. */
export function BackHome() {
  return (
    <Link
      href="/"
      className="inline-flex w-fit items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-sm font-semibold text-ink no-underline hover:border-brand hover:text-brand"
    >
      <span aria-hidden>←</span> Voltar para o início
    </Link>
  );
}
