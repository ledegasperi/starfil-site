"use client";
import { useMemo, useState } from "react";
import type { Position } from "@/lib/labels";
import { columnOf, FilterCell, FilterLines, usedColumns, type RowFilter } from "./filter-columns";

export type AppRow = { model: string; engine: string | null; version: string; years: string; segment: string; filters: RowFilter[] };

export type AppGroup = { manufacturer: string; rows: AppRow[] };

function plain(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/**
 * Aplicações do produto: uma tabela por montadora (cartões no celular) e
 * campo para filtrar. As montadoras vêm sempre recolhidas (pedido do
 * Leandro); ao filtrar, as que têm resultado abrem.
 */
export function ApplicationsList({ groups, position }: { groups: AppGroup[]; position: Position | null }) {
  const total = groups.reduce((n, g) => n + g.rows.length, 0);
  const [query, setQuery] = useState("");
  const [toggled, setToggled] = useState<Set<string>>(new Set());

  const filtered = useMemo(() => {
    const tokens = plain(query).split(/\s+/).filter(Boolean);
    if (!tokens.length) return groups;
    return groups
      .map((g) => ({
        ...g,
        rows: g.rows.filter((r) => {
          const text = plain(`${g.manufacturer} ${r.model} ${r.engine ?? ""} ${r.version} ${r.years} ${r.segment}`);
          return tokens.every((t) => text.includes(t));
        }),
      }))
      .filter((g) => g.rows.length);
  }, [groups, query]);

  const filtering = query.trim().length > 0;
  // A coluna do filtro aberto fica destacada
  const mine = position ? columnOf(position).key : null;
  // As mesmas colunas em todas as montadoras, para as tabelas ficarem alinhadas
  const allCols = useMemo(() => usedColumns(groups.flatMap((g) => g.rows)), [groups]);
  const cols = (g: AppGroup) => (void g, allCols);
  const shown = filtered.reduce((n, g) => n + g.rows.length, 0);
  const isOpen = (name: string) => {
    const byDefault = filtering;
    return toggled.has(name) ? !byDefault : byDefault;
  };
  const toggle = (name: string) =>
    setToggled((s) => {
      const n = new Set(s);
      if (n.has(name)) n.delete(name);
      else n.add(name);
      return n;
    });

  return (
    <div className="flex flex-col gap-4">
      {total > 8 && (
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex min-w-0 flex-[1_1_280px] flex-col gap-1 text-sm font-medium">
            <span className="sr-only">Filtrar aplicações</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filtrar por montadora, modelo, motor ou ano"
              className="h-11 rounded-lg border border-line px-3 text-[15px] outline-none focus:border-brand"
            />
          </label>
          {filtering && (
            <span className="text-sm text-muted" aria-live="polite">
              {shown} de {total}
            </span>
          )}
        </div>
      )}
      {filtering && !shown && <p className="text-muted">Nenhuma aplicação com “{query}”.</p>}
      {filtered.map((g) => {
        const open = isOpen(g.manufacturer);
        return (
          <div key={g.manufacturer} className="rounded-xl border border-line">
            <h3>
              <button
                type="button"
                aria-expanded={open}
                onClick={() => toggle(g.manufacturer)}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left font-semibold"
              >
                <span>
                  {g.manufacturer} <span className="font-normal text-muted">({g.rows.length})</span>
                </span>
                <span aria-hidden className={`text-muted transition-transform ${open ? "rotate-180" : ""}`}>
                  ▾
                </span>
              </button>
            </h3>
            {open && (
              <>
                {/* Tela larga: tabela, uma coluna por tipo de filtro */}
                <div className="hidden overflow-x-auto border-t border-line md:block">
                  {/* Larguras mínimas: com muitos tipos a tabela rola para o lado em vez de encavalar as colunas */}
                  <table className="w-full table-fixed text-left text-[15px]" style={{ minWidth: 390 + allCols.length * 100 }}>
                    <colgroup>
                      <col style={{ width: 160 }} />
                      <col style={{ width: 110 }} />
                      <col style={{ width: 120 }} />
                      {allCols.map((c) => (
                        <col key={c.key} style={{ width: 100 }} />
                      ))}
                    </colgroup>
                    <thead className="bg-paper text-sm text-muted">
                      <tr>
                        <th className="px-4 py-2 font-semibold">Modelo</th>
                        <th className="px-3 py-2 font-semibold">Motor</th>
                        <th className="px-3 py-2 font-semibold">Anos</th>
                        {cols(g).map((c) => (
                          <th
                            key={c.key}
                            className={`px-2.5 py-2 text-[13px] leading-tight font-semibold ${c.key === mine ? "bg-brand/[0.06] text-brand" : ""}`}
                          >
                            {c.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="zebra">
                      {g.rows.map((r, j) => (
                        <tr key={j} className="border-t border-line align-top">
                          <td className="px-4 py-2">
                            <span className="font-medium">{r.model}</span>
                            {r.version && <span className="block text-sm text-muted">{r.version}</span>}
                          </td>
                          <td className="px-3 py-2">{r.engine ?? "–"}</td>
                          <td className="px-3 py-2">
                            <span className="whitespace-nowrap">{r.years}</span>
                            <span className="block text-sm text-muted">{r.segment}</span>
                          </td>
                          {cols(g).map((c) => (
                            <FilterCell key={c.key} filters={r.filters} col={c} highlight={c.key === mine} />
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {/* Celular: cartões */}
                <ul className="zebra divide-y divide-line border-t border-line md:hidden">
                  {g.rows.map((r, j) => (
                    <li key={j} className="flex flex-col gap-0.5 px-4 py-3 text-[15px]">
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="font-semibold">
                          {r.model} {r.engine && <span className="font-normal">{r.engine}</span>}
                        </span>
                        <span className="whitespace-nowrap text-sm">{r.years}</span>
                      </div>
                      {r.version && <span className="text-sm text-muted">{r.version}</span>}
                      <FilterLines filters={r.filters} />
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
