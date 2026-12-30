import type { Metadata } from "next";
import Image from "next/image";
import logo from "../../../public/logo-starfil-cor.png";

export const metadata: Metadata = { title: "Em construção", robots: { index: false } };

export default async function EmConstrucao({ searchParams }: PageProps<"/em-construcao">) {
  const expirado = (await searchParams).expirado;
  return (
    // Cobre o cabeçalho e o rodapé do site, que ficam fechados nesta fase
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 bg-ink px-6 text-center text-white">
      <span className="rounded-2xl bg-white px-8 py-6">
        <Image src={logo} alt="Starfil Filtros Automotivos" priority className="h-24 w-auto" />
      </span>
      <p className="max-w-md text-lg text-[#D9D6CF]">Nosso novo site está em construção.</p>
      {expirado && <p className="max-w-md text-sm text-[#BDB9B0]">Este link de visualização expirou ou foi cancelado.</p>}
    </div>
  );
}
