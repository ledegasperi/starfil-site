import type { Metadata } from "next";
import { Archivo, Inter } from "next/font/google";
import Link from "next/link";
import { SearchBox } from "@/components/search-box";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const archivo = Archivo({ variable: "--font-archivo", subsets: ["latin"], weight: ["500", "700", "800"] });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL ?? "http://localhost:3000"),
  title: { default: "Starfil Filtros Automotivos", template: "%s | Starfil" },
  description:
    "Catálogo de filtros Starfil: busque por código, equivalência de outras marcas ou pelo veículo. Linha leve, pesada e agrícola.",
};

const NAV = [
  { href: "/catalogo", label: "Catálogo" },
  { href: "/veiculos", label: "Buscar por veículo" },
  { href: "/catalogo?status=lancamento", label: "Lançamentos" },
];

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${inter.variable} ${archivo.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <header className="border-b border-line bg-white">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3 sm:px-6">
            <Link href="/" className="flex items-center gap-2 no-underline" aria-label="Starfil, página inicial">
              <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7-6.2-3.7-6.2 3.7 1.6-7L2 9.2l7.1-.6z" fill="#C8102E" />
              </svg>
              <span className="font-display text-2xl font-extrabold tracking-wide text-brand">STARFIL</span>
            </Link>
            <nav aria-label="Principal" className="flex flex-wrap gap-5 text-[15px] font-medium">
              {NAV.map((n) => (
                <Link key={n.href} href={n.href} className="hover:text-brand-dark">
                  {n.label}
                </Link>
              ))}
            </nav>
            <div className="ml-auto w-full sm:w-80">
              <SearchBox compact />
            </div>
          </div>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="bg-ink text-[#D9D6CF]">
          <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-6 px-4 py-10 text-sm sm:px-6">
            <div className="flex flex-col gap-1">
              <span className="font-display text-xl font-extrabold text-white">STARFIL</span>
              <span>Filtros automotivos para linha leve, pesada e agrícola.</span>
            </div>
            <div className="flex flex-wrap gap-6">
              <Link href="/catalogo" className="text-white">Catálogo</Link>
              <Link href="/veiculos" className="text-white">Buscar por veículo</Link>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
