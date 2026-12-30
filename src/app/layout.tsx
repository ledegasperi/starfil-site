import type { Metadata } from "next";
import { Archivo, Inter } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import logo from "../../public/logo-starfil-cor.png";
import logoBranco from "../../public/logo-starfil-branco.png";
import { HeaderSearch } from "@/components/header-search";
import { HeaderSocial } from "@/components/header-social";
import { SiteNav } from "@/components/site-nav";
import { positionsWithProducts } from "@/lib/catalog";
import { CONTACT, contactLines, socialLinks } from "@/lib/contact";
import { SocialIcon } from "@/components/social-icon";
import { POSITION_SLUGS, POSITIONS } from "@/lib/labels";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const archivo = Archivo({ variable: "--font-archivo", subsets: ["latin"], weight: ["500", "700", "800"] });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL ?? "http://localhost:3000"),
  title: { default: "Starfil Filtros Automotivos", template: "%s | Starfil" },
  description: "Catálogo de filtros Starfil: busque por código, equivalência de outras marcas ou pelo veículo. Linha leve, pesada e agrícola.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Tipos com filtro cadastrado, para o submenu Produtos
  const navTypes = (await positionsWithProducts().catch(() => [])).map(({ position: p }) => ({
    href: `/catalogo/${POSITION_SLUGS[p]}`,
    label: POSITIONS[p],
  }));
  return (
    <html lang="pt-BR" className={`${inter.variable} ${archivo.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 gap-y-2 px-4 py-2.5 sm:px-6">
            <Link href="/" className="flex shrink-0 items-center no-underline" aria-label="Starfil, página inicial" title="Página inicial">
              {/* Logo colorido do Leandro (30/12/2026), com o fundo quadriculado removido */}
              <Image src={logo} alt="Starfil Filtros Automotivos" priority className="h-[57px] w-auto sm:h-[66px]" />
            </Link>
            <SiteNav types={navTypes} />
            <HeaderSearch />
            <HeaderSocial />
          </div>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="bg-[#20294d] text-[#C9CEE2]">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 text-sm sm:grid-cols-2 sm:px-6 lg:grid-cols-[1.3fr_1fr_1fr_1.2fr]">
            <div className="flex flex-col gap-4">
              <Link href="/" className="self-start" aria-label="Starfil, página inicial">
                <Image src={logoBranco} alt="Starfil Filtros Automotivos" className="h-[54px] w-auto" />
              </Link>
              <p className="max-w-xs leading-relaxed">Indústria de filtros para o setor automotivo e industrial, em Mendes (RJ) desde 1999.</p>
            </div>
            <FooterCol
              title="Site"
              links={[
                ["Início", "/"],
                ["Empresa", "/empresa"],
                ["Produtos", "/catalogo"],
                ["Lançamentos", "/lancamentos"],
                ["Contato", "/contato"],
              ]}
            />
            <FooterCol
              title="Produtos"
              links={[
                ["Por veículo", "/veiculos"],
                ["Por medidas", "/medidas"],
                ["Filtros de ar", "/catalogo/ar"],
                ["Filtros de óleo", "/catalogo/oleo"],
                ["Filtros de combustível", "/catalogo/combustivel"],
              ]}
            />
            <div className="flex flex-col gap-3">
              <h2 className="font-display text-base font-bold text-white">Contato</h2>
              {/* Os dados vêm de src/lib/contact.ts: só aparece o que estiver preenchido */}
              <ul className="flex flex-col gap-2">
                {contactLines().map((c) => (
                  <li key={c.label}>
                    {c.href ? (
                      <a href={c.href} className="text-[#C9CEE2] no-underline hover:text-accent">
                        {c.value}
                      </a>
                    ) : (
                      c.value
                    )}
                  </li>
                ))}
              </ul>
              {socialLinks().length > 0 && (
                <ul className="flex gap-3">
                  {socialLinks().map((r) => (
                    <li key={r.net}>
                      <a
                        href={r.href}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`Starfil no ${r.label}`}
                        title={r.label}
                        className="flex h-10 w-10 items-center justify-center rounded-full border border-white/25 text-white transition-colors hover:border-accent hover:bg-accent"
                      >
                        <SocialIcon net={r.net} />
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          <div className="border-t border-white/10">
            <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 px-4 py-4 text-xs text-[#9AA2C2] sm:px-6">
              <span>© {new Date().getFullYear()} Starfil Filtros Automotivos. Todos os direitos reservados.</span>
              {CONTACT.cnpj && <span>CNPJ {CONTACT.cnpj}</span>}
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}

function FooterCol({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div className="flex flex-col gap-3">
      <h2 className="font-display text-base font-bold text-white">{title}</h2>
      <ul className="flex flex-col gap-2">
        {links.map(([label, href]) => (
          <li key={href}>
            <Link href={href} className="text-[#C9CEE2] no-underline hover:text-accent">
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
