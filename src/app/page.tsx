import Image from "next/image";
import Link from "next/link";
import { HomeSearch } from "@/components/home-search";
import { ICONS } from "@/components/type-card";
import { positionsWithProducts } from "@/lib/catalog";
import { POSITION_SLUGS, POSITIONS } from "@/lib/labels";

export const dynamic = "force-dynamic";

// Fotos dos segmentos: espaço reservado até chegarem as fotos (public/segmentos/<slug>.jpg)
const SEGMENT_CARDS = [
  { label: "Linha leve", href: "/veiculos?segmento=auto" },
  { label: "Linha pesada", href: "/veiculos?segmento=caminhao" },
  { label: "Agrícola", href: "/veiculos?segmento=trator" },
  { label: "Industrial", href: "/veiculos?segmento=industrial" },
];

// Composição do topo com as ilustrações dos tipos (até chegar a foto do produto em fundo liso)
const HERO = [
  { icon: "ar_primario", cls: "left-[4%] top-[6%] w-[46%]" },
  { icon: "ar_cabine", cls: "right-[2%] top-[0%] w-[40%]" },
  { icon: "lubrificante", cls: "left-[30%] bottom-[2%] w-[36%]" },
  { icon: "combustivel", cls: "right-[4%] bottom-[8%] w-[30%]" },
];

export default async function Home() {
  const types = await positionsWithProducts();
  return (
    <>
      <section className="bg-paper">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-14 pt-12 sm:px-6 lg:grid-cols-[1.15fr_1fr] lg:pt-16">
          <div className="flex flex-col gap-4">
            <h1 className="font-display text-4xl font-extrabold leading-[1.05] sm:text-[56px]">
              Encontre o filtro certo para <span className="text-brand">sua aplicação.</span>
            </h1>
            <p className="text-lg text-muted">Pesquise por código Starfil, código original, veículo ou medidas.</p>
          </div>
          <div aria-hidden className="relative mx-auto hidden aspect-[5/4] w-full max-w-md lg:block">
            {HERO.map((h) => (
              <Image key={h.icon} src={`/icones/${h.icon}.webp`} alt="" width={192} height={192} className={`absolute object-contain ${h.cls}`} />
            ))}
          </div>
          <div className="lg:col-span-2">
            <HomeSearch />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pt-16 sm:px-6">
        <h2 className="mb-6 font-display text-2xl font-bold">Tipos de filtro</h2>
        <div className="grid grid-cols-3 gap-x-3 gap-y-8 sm:grid-cols-4 lg:grid-cols-8">
          {types.map(({ position: p }) => {
            const icon = ICONS[p];
            return (
              <Link key={p} href={`/catalogo/${POSITION_SLUGS[p]}`} className="group flex flex-col items-center gap-3 text-center text-sm sm:text-[15px] font-semibold no-underline">
                <span className="flex size-20 items-center justify-center rounded-full sm:size-24 bg-paper transition-colors group-hover:bg-[#ece8e0]">
                  {icon ? <Image src={`/icones/${icon}.webp`} alt="" width={80} height={80} className="size-14 object-contain sm:size-16" /> : null}
                </span>
                <span className="group-hover:text-brand">{POSITIONS[p].replace(/^Filtro (de |da |do )?/, "").replace(/^./, (c) => c.toUpperCase())}</span>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-20 pt-16 sm:px-6">
        <h2 className="mb-6 font-display text-2xl font-bold">Segmentos</h2>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {SEGMENT_CARDS.map((s) => (
            <Link key={s.label} href={s.href} className="group flex flex-col gap-3 no-underline">
              <span className="flex aspect-[4/3] items-center justify-center rounded-xl bg-paper text-sm text-muted transition-colors group-hover:bg-[#ece8e0]">Foto</span>
              <span className="text-[17px] font-semibold group-hover:text-brand">{s.label}</span>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
