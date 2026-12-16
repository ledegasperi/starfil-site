import type { Metadata } from "next";

export const metadata: Metadata = { title: "Em construção", robots: { index: false } };

export default async function EmConstrucao({ searchParams }: PageProps<"/em-construcao">) {
  const expirado = (await searchParams).expirado;
  return (
    // Cobre o cabeçalho e o rodapé do site, que ficam fechados nesta fase
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 bg-ink px-6 text-center text-white">
      <svg width="56" height="56" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7-6.2-3.7-6.2 3.7 1.6-7L2 9.2l7.1-.6z" fill="#C8102E" />
      </svg>
      <h1 className="font-display text-4xl font-extrabold tracking-wide">STARFIL</h1>
      <p className="max-w-md text-lg text-[#D9D6CF]">Nosso novo site está em construção.</p>
      {expirado && <p className="max-w-md text-sm text-[#BDB9B0]">Este link de visualização expirou ou foi cancelado.</p>}
    </div>
  );
}
