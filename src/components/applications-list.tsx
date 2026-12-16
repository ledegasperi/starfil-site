"use client";
import { useMemo, useState } from "react";

export type AppRow = { model: string; engine: string | null; version: string; years: string; segment: string };
export type AppGroup = { manufacturer: string; rows: AppRow[] };

function plain(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

const OPEN_FIRST = 3;

/**
 * Aplicações do produto: uma tabela por montadora (cartões no celular),
 * campo para filtrar e montadoras recolhíveis quando a lista é longa.
 */
export function ApplicationsList({ groups }: { groups: AppGroup[] }) {
  const total = groups.reduce((n, g) => n + g.rows.length, 0);
  const long = groups.length > OPEN_FIRST + 1 && total > 10;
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
  const shown = filtered.reduce((n, g) => n + g.rows.length, 0);
  const isOpen = (name: string, i: number) => {
    const byDefault = filtering || !long || i < OPEN_FIRST;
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
      {filtered.map((g, i) => {
        const open = isOpen(g.manufacturer, i);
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
                <span aria-hidden className={`text-muted transition-transform ${open ? "rotate-180" : ""}`}>▾</span>
              </button>
            </h3>
            {open && (
              <>
                {/* Tela larga: tabela */}
                <table className="hidden w-full table-fixed border-t border-line text-left text-[15px] md:table">
                  <colgroup>
                    <col className="w-[20%]" />
                    <col className="w-[20%]" />
                    <col />
                    <col className="w-[17%]" />
                    <col className="w-[13%]" />
                  </colgroup>
                  <thead className="bg-paper text-sm text-muted">
                    <tr>
                      <th className="px-4 py-2 font-semibold">Modelo</th>
                      <th className="px-4 py-2 font-semibold">Motor</th>
                      <th className="px-4 py-2 font-semibold">Versão</th>
                      <th className="px-4 py-2 font-semibold">Anos</th>
                      <th className="px-4 py-2 font-semibold">Linha</th>
                    </tr>
                  </thead>
                  <tbody>
                    {g.rows.map((r, j) => (
                      <tr key={j} className="border-t border-line align-top">
                        <td className="px-4 py-2 font-medium">{r.model}</td>
                        <td className="px-4 py-2">{r.engine ?? "–"}</td>
                        <td className="px-4 py-2 text-muted">{r.version || "–"}</td>
                        <td className="whitespace-nowrap px-4 py-2">{r.years}</td>
                        <td className="px-4 py-2 text-muted">{r.segment}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {/* Celular: cartões */}
                <ul className="divide-y divide-line border-t border-line md:hidden">
                  {g.rows.map((r, j) => (
                    <li key={j} className="flex flex-col gap-0.5 px-4 py-3 text-[15px]">
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="font-semibold">
                          {r.model} {r.engine && <span className="font-normal">{r.engine}</span>}
                        </span>
                        <span className="whitespace-nowrap text-sm">{r.years}</span>
                      </div>
                      {r.version && <span className="text-sm text-muted">{r.version}</span>}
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
