"use client";
import Link from "next/link";
import { useState } from "react";
import { SearchBox } from "@/components/search-box";
import { VehicleSearch } from "@/components/vehicle-search";

const TABS = [
  { key: "codigo", label: "Código" },
  { key: "veiculo", label: "Veículo" },
  { key: "medidas", label: "Medidas" },
] as const;

/** Um bloco só de busca na home, com abas Código / Veículo / Medidas. */
export function HomeSearch() {
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("codigo");
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-5 shadow-[0_8px_30px_rgba(23,24,26,0.06)] sm:p-6">
      <div role="tablist" aria-label="Tipo de busca" className="flex gap-1 self-start rounded-lg bg-paper p-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`rounded-md px-4 py-2 text-[15px] font-semibold ${tab === t.key ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink"}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === "codigo" && (
        <div className="flex flex-col gap-2">
          <SearchBox light />
          <p className="text-sm text-muted">Código Starfil, código original, outra marca ou aplicação. Vários códigos de uma vez? Separe por vírgula.</p>
        </div>
      )}
      {tab === "veiculo" && <VehicleSearch buttonClassName="bg-brand text-white" />}
      {tab === "medidas" && (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="max-w-xl text-[15px] text-muted">Tem o filtro na mão e não acha o código? Informe altura, diâmetros e rosca e veja os filtros com medidas parecidas.</p>
          <Link href="/medidas" className="h-12 rounded-lg bg-brand px-6 text-[15px] font-bold leading-[48px] text-white no-underline hover:bg-brand-dark">
            Buscar por medidas
          </Link>
        </div>
      )}
    </div>
  );
}
