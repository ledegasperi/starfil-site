"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { SEGMENTS, type Segment } from "@/lib/labels";

export type Options = {
  manufacturers: { value: string; label: string }[];
  models: { value: string; label: string }[];
  years: number[];
  engines: string[];
};

export type VehicleSearchValue = {
  segmento?: string;
  montadora?: string;
  modelo?: string;
  ano?: string;
  motor?: string;
};

const EMPTY: Options = { manufacturers: [], models: [], years: [], engines: [] };

/**
 * Seletores em cascata: linha, montadora, modelo, ano e motor. Cada lista só
 * mostra opções que têm filtro cadastrado. O resultado vai para a URL, para
 * poder compartilhar o link.
 */
export function VehicleSearch({
  initial = {},
  initialOptions,
  dark = false,
}: {
  initial?: VehicleSearchValue;
  initialOptions?: Options;
  dark?: boolean;
}) {
  const router = useRouter();
  const [v, setV] = useState<VehicleSearchValue>({ segmento: "auto", ...initial });
  const [opts, setOpts] = useState<Options>(initialOptions ?? EMPTY);
  const [pending, startTransition] = useTransition();
  const [needMaker, setNeedMaker] = useState(false);
  const makerRef = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    const p = new URLSearchParams();
    if (v.segmento) p.set("segmento", v.segmento);
    if (v.montadora) p.set("montadora", v.montadora);
    if (v.modelo) p.set("modelo", v.modelo);
    if (v.ano) p.set("ano", v.ano);
    const ctrl = new AbortController();
    fetch(`/api/veiculos/opcoes?${p}`, { signal: ctrl.signal })
      .then((r) => r.json())
      .then(setOpts)
      .catch(() => {});
    return () => ctrl.abort();
  }, [v.segmento, v.montadora, v.modelo, v.ano]);

  const set = (key: keyof VehicleSearchValue, value: string) => {
    const order: (keyof VehicleSearchValue)[] = ["segmento", "montadora", "modelo", "ano", "motor"];
    const next: VehicleSearchValue = { ...v, [key]: value || undefined };
    for (const k of order.slice(order.indexOf(key) + 1)) next[k] = undefined;
    setV(next);
    if (next.montadora) setNeedMaker(false);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    // Só a linha não basta: fica na mesma tela e pede a montadora
    if (!v.montadora) {
      setNeedMaker(true);
      makerRef.current?.focus();
      return;
    }
    const p = new URLSearchParams();
    for (const [k, val] of Object.entries(v)) if (val) p.set(k, val);
    startTransition(() => router.push(`/veiculos?${p}`));
  };

  const labelCls = `flex flex-col gap-1.5 text-[13px] ${dark ? "text-[#D9D6CF]" : "text-muted"}`;
  const selectCls = "h-12 rounded-lg border border-line bg-white px-3 text-[15px] text-ink disabled:opacity-60";

  return (
    <form onSubmit={submit} className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-6">
      <label className={labelCls}>
        Linha
        <select className={selectCls} value={v.segmento ?? ""} onChange={(e) => set("segmento", e.target.value)}>
          {(Object.keys(SEGMENTS) as Segment[]).map((s) => (
            <option key={s} value={s}>{SEGMENTS[s]}</option>
          ))}
        </select>
      </label>
      <label className={labelCls}>
        Montadora
        <select
          ref={makerRef}
          className={`${selectCls} ${needMaker ? "border-2 border-brand ring-2 ring-brand/30" : ""}`}
          value={v.montadora ?? ""}
          aria-invalid={needMaker || undefined}
          aria-describedby={needMaker ? "vs-need-maker" : undefined}
          onChange={(e) => set("montadora", e.target.value)}
        >
          <option value="">Selecione</option>
          {opts.manufacturers.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </label>
      <label className={labelCls}>
        Modelo
        <select className={selectCls} value={v.modelo ?? ""} disabled={!v.montadora} onChange={(e) => set("modelo", e.target.value)}>
          <option value="">Todos</option>
          {opts.models.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </label>
      <label className={labelCls}>
        Ano
        <select className={selectCls} value={v.ano ?? ""} disabled={!v.modelo} onChange={(e) => set("ano", e.target.value)}>
          <option value="">Todos</option>
          {opts.years.map((y) => (
            <option key={y} value={y}>{y}</option>
          ))}
        </select>
      </label>
      <label className={labelCls}>
        Motor
        <select className={selectCls} value={v.motor ?? ""} disabled={!v.modelo} onChange={(e) => set("motor", e.target.value)}>
          <option value="">Todos</option>
          {opts.engines.map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
      </label>
      <button
        type="submit"
        disabled={pending}
        className="h-12 rounded-lg bg-accent px-4 text-[15px] font-bold text-ink hover:brightness-95 disabled:opacity-70"
      >
        {pending ? "Buscando…" : "Ver filtros"}
      </button>
      {needMaker && (
        <p id="vs-need-maker" role="alert" className={`col-span-full -mt-1 text-sm font-semibold ${dark ? "text-accent" : "text-brand"}`}>
          Selecione a montadora para ver os filtros.
        </p>
      )}
    </form>
  );
}
