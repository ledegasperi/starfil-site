"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";

export const NAV = [
  { href: "/empresa", label: "Empresa" },
  { href: "/catalogo", label: "Catálogo" },
  { href: "/veiculos", label: "Buscar por veículo" },
  { href: "/medidas", label: "Busca por medidas" },
  { href: "/catalogo?status=lancamento", label: "Lançamentos" },
];

/** Menu principal: página atual destacada; no celular vira um botão "Menu". */
export function SiteNav() {
  const path = usePathname();
  const sp = useSearchParams();
  const [open, setOpen] = useState(false);
  const isActive = (href: string) => {
    const [p, q] = href.split("?");
    if (q) return path === p && sp.toString() === q;
    if (p === "/catalogo") return (path === p && !sp.get("status")) || path.startsWith("/catalogo/") || path.startsWith("/produto/");
    return path === p || path.startsWith(p + "/");
  };
  const links = NAV.map((n) => {
    const active = isActive(n.href);
    return (
      <Link
        key={n.href}
        href={n.href}
        aria-current={active ? "page" : undefined}
        onClick={() => setOpen(false)}
        className={`relative py-2 text-[15px] font-semibold no-underline transition-colors md:py-1 ${
          active ? "text-brand" : "text-ink hover:text-brand"
        } md:after:absolute md:after:inset-x-0 md:after:-bottom-[21px] md:after:h-[3px] md:after:rounded-full ${active ? "md:after:bg-brand" : ""}`}
      >
        {n.label}
      </Link>
    );
  });
  return (
    <>
      <nav aria-label="Principal" className="hidden items-center gap-6 md:flex">
        {links}
      </nav>
      <button
        type="button"
        aria-expanded={open}
        aria-controls="menu-celular"
        onClick={() => setOpen((o) => !o)}
        className="ml-auto flex h-11 items-center gap-2 rounded-lg border border-line px-3 text-[15px] font-semibold md:hidden"
      >
        <span aria-hidden className="flex w-5 flex-col gap-1">
          <span className="h-0.5 rounded bg-ink" />
          <span className="h-0.5 rounded bg-ink" />
          <span className="h-0.5 rounded bg-ink" />
        </span>
        Menu
      </button>
      {open && (
        <nav id="menu-celular" aria-label="Principal" className="order-last flex w-full flex-col divide-y divide-line border-t border-line md:hidden">
          {links}
        </nav>
      )}
    </>
  );
}
