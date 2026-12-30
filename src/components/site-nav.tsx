"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { SocialIcon } from "@/components/social-icon";
import { socialLinks } from "@/lib/contact";

export type NavLink = { href: string; label: string };

/**
 * Menu principal (aprovado pelo Leandro em 30/12/2026): Empresa, Produtos
 * (submenu), Lançamentos e Contato. Página atual destacada; o submenu abre por
 * clique, toque ou teclado (Esc fecha). No celular vira o botão "Menu".
 */
export function SiteNav({ types }: { types: NavLink[] }) {
  const path = usePathname();
  const [open, setOpen] = useState(false); // menu do celular
  const [sub, setSub] = useState(false); // submenu Produtos (computador)
  const subRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!sub) return;
    const onDown = (e: MouseEvent) => {
      if (!subRef.current?.contains(e.target as Node)) setSub(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSub(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [sub]);

  const productLinks: NavLink[] = [
    { href: "/catalogo", label: "Todos os produtos" },
    ...types,
    { href: "/veiculos", label: "Buscar por veículo" },
    { href: "/medidas", label: "Busca por medidas" },
  ];
  const productsActive = ["/catalogo", "/produto", "/veiculos", "/medidas", "/equivalencias"].some((p) => path === p || path.startsWith(p + "/"));
  const active = (href: string) => path === href || path.startsWith(href + "/");
  const close = () => {
    setOpen(false);
    setSub(false);
  };

  return (
    <>
      <nav aria-label="Principal" className="hidden items-center gap-7 md:flex">
        <Top href="/empresa" label="Empresa" on={active("/empresa")} onClick={close} />
        <div ref={subRef} className="relative">
          <button
            type="button"
            aria-expanded={sub}
            aria-controls="submenu-produtos"
            onClick={() => setSub((s) => !s)}
            className={`${topCls(productsActive)} flex items-center gap-1`}
          >
            Produtos
            <span aria-hidden className={`text-xs transition-transform ${sub ? "rotate-180" : ""}`}>
              ▾
            </span>
          </button>
          {sub && (
            <ul
              id="submenu-produtos"
              className="absolute left-1/2 top-full z-50 mt-5 w-64 -translate-x-1/2 overflow-hidden rounded-xl border border-line bg-white py-2 shadow-lg"
            >
              {productLinks.map((l, i) => (
                <li key={l.href} className={i === types.length + 1 ? "mt-2 border-t border-line pt-2" : ""}>
                  <Link
                    href={l.href}
                    onClick={close}
                    aria-current={path === l.href ? "page" : undefined}
                    className={`block px-4 py-2 text-[15px] no-underline hover:bg-paper hover:text-brand ${path === l.href ? "font-semibold text-brand" : "text-ink"} ${i === 0 ? "font-semibold" : ""}`}
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
        <Top href="/lancamentos" label="Lançamentos" on={active("/lancamentos")} onClick={close} />
        <Top href="/contato" label="Contato" on={active("/contato")} onClick={close} />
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
        <nav id="menu-celular" aria-label="Principal" className="order-last flex w-full flex-col border-t border-line text-[15px] md:hidden">
          <MobileLink href="/empresa" label="Empresa" on={active("/empresa")} onClick={close} />
          <details className="group border-t border-line" open={productsActive}>
            <summary className={`flex cursor-pointer list-none items-center justify-between py-3 font-semibold ${productsActive ? "text-brand" : ""}`}>
              Produtos{" "}
              <span aria-hidden className="text-xs transition-transform group-open:rotate-180">
                ▾
              </span>
            </summary>
            <ul className="flex flex-col pb-2 pl-4">
              {productLinks.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} onClick={close} className={`block py-2 no-underline ${path === l.href ? "font-semibold text-brand" : "text-ink"}`}>
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </details>
          <MobileLink href="/lancamentos" label="Lançamentos" on={active("/lancamentos")} onClick={close} />
          <MobileLink href="/contato" label="Contato" on={active("/contato")} onClick={close} />
          {socialLinks().length > 0 && (
            <ul className="flex gap-3 border-t border-line py-3">
              {socialLinks().map((r) => (
                <li key={r.net}>
                  <a
                    href={r.href}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 font-semibold text-[#20294d] no-underline hover:text-brand"
                  >
                    <SocialIcon net={r.net} />
                    {r.label}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </nav>
      )}
    </>
  );
}

function topCls(on: boolean) {
  return `relative py-1 text-[15px] font-semibold no-underline transition-colors after:absolute after:inset-x-0 after:-bottom-[21px] after:h-[3px] after:rounded-full ${
    on ? "text-brand after:bg-brand" : "text-ink hover:text-brand"
  }`;
}

function Top({ href, label, on, onClick }: NavLink & { on: boolean; onClick: () => void }) {
  return (
    <Link href={href} aria-current={on ? "page" : undefined} onClick={onClick} className={topCls(on)}>
      {label}
    </Link>
  );
}

function MobileLink({ href, label, on, onClick }: NavLink & { on: boolean; onClick: () => void }) {
  return (
    <Link
      href={href}
      onClick={onClick}
      aria-current={on ? "page" : undefined}
      className={`border-t border-line py-3 font-semibold no-underline first:border-t-0 ${on ? "text-brand" : "text-ink"}`}
    >
      {label}
    </Link>
  );
}
