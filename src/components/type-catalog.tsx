"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { PhotoHover } from "./photo-hover";

export type TypeCatalogRow = {
  code: string;
  slug: string;
  status: string;
  text: string;
  line: string | null;
  makers: string[];
  image: string | null;
};

const selectCls = "h-11 min-w-48 rounded-lg border border-line bg-white px-3 text-[15px] font-normal text-ink";

/** Conta as opções de um campo nas linhas dadas, em ordem alfabética. */
function countBy(rows: TypeCatalogRow[], pick: (r: TypeCatalogRow) => string[]) {
  const counts = new Map<string, number>();
  for (const r of rows) for (const v of new Set(pick(r))) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts].sort((a, b) => a[0].localeCompare(b[0], "pt-BR"));
}

/**
 * Lista de um tipo de filtro com filtros por Linha e Montadora (dos números
 * originais). Cada seletor só mostra opções que existem com o outro aplicado.
 */
export function TypeCatalog({ rows }: { rows: TypeCatalogRow[] }) {
  const [line, setLine] = useState("");
  const [maker, setMaker] = useState("");

  const byLine = (r: TypeCatalogRow) => !line || r.line === line;
  const byMaker = (r: TypeCatalogRow) => !maker || r.makers.includes(maker);

  const lines = useMemo(() => countBy(rows.filter(byMaker), (r) => (r.line ? [r.line] : [])), [rows, maker]); // eslint-disable-line react-hooks/exhaustive-deps
  const makers = useMemo(() => countBy(rows.filter(byLine), (r) => r.makers), [rows, line]); // eslint-disable-line react-hooks/exhaustive-deps
  const list = rows.filter((r) => byLine(r) && byMaker(r));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1.5 text-[15px] font-bold text-ink">
          Linha
          <select className={selectCls} value={line} onChange={(e) => setLine(e.target.value)}>
            <option value="">Todas</option>
            {lines.map(([v, n]) => (
              <option key={v} value={v}>
                {v} ({n})
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-[15px] font-bold text-ink">
          Montadora
          <select className={selectCls} value={maker} onChange={(e) => setMaker(e.target.value)}>
            <option value="">Todas</option>
            {makers.map(([v, n]) => (
              <option key={v} value={v}>
                {v} ({n})
              </option>
            ))}
          </select>
        </label>
        {(line || maker) && (
          <button
            type="button"
            className="h-11 px-2 text-sm text-muted underline"
            onClick={() => {
              setLine("");
              setMaker("");
            }}
          >
            Limpar filtros
          </button>
        )}
        <span className="ml-auto self-end pb-3 text-sm text-muted">
          {list.length} {list.length === 1 ? "filtro" : "filtros"}
        </span>
      </div>

      {list.length === 0 ? (
        <p className="rounded-xl border border-line p-6 text-muted">Nenhum filtro com essa combinação.</p>
      ) : (
        <ul className="zebra divide-y divide-line rounded-xl border border-line">
          {list.map((p) => (
            <li key={p.slug}>
              <Link
                href={`/produto/${p.slug}`}
                className={`flex items-baseline gap-4 px-4 py-2.5 no-underline hover:bg-paper ${p.status === "fora_de_linha" ? "text-muted" : ""}`}
              >
                <PhotoHover image={p.image} className="w-28 shrink-0 font-display text-[17px] font-bold">
                  {p.code}
                </PhotoHover>
                <span className="min-w-0 flex-1 truncate text-sm text-muted">{p.text}</span>
                <span className="hidden w-44 shrink-0 text-center text-sm text-muted sm:inline">
                  {p.line ? `Linha ${p.line}` : ""}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
