"use client";
import Link from "next/link";
import { Fragment, useMemo, useState } from "react";

export type OtherFilter = { code: string; slug: string; type: string; image: string | null };
export type AppRow = { model: string; engine: string | null; version: string; years: string; segment: string; others: OtherFilter[] };

export type AppGroup = { manufacturer: string; rows: AppRow[] };

function plain(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** Código com prévia da foto ao passar o mouse (a foto só carrega nessa hora). */
function OtherCode({ f }: { f: OtherFilter }) {
  const [hover, setHover] = useState(false);
  return (
    <span className="relative" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      <Link href={`/produto/${f.slug}`} title={`${f.type} ${f.code}`} className="font-semibold no-underline hover:underline">
        {f.code}
      </Link>
      {hover && (
        <span className="pointer-events-none absolute bottom-full left-0 z-20 mb-2 flex w-36 flex-col items-center gap-1 rounded-lg border border-line bg-white p-2 shadow-lg">
          {f.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/img/${f.image}-thumb.webp`} alt="" className="h-24 w-full object-contain" />
          ) : (
            <span className="flex h-16 w-full items-center justify-center rounded bg-paper text-xs text-muted">Foto em breve</span>
          )}
          <span className="text-center text-xs text-muted">{f.type}</span>
        </span>
      )}
    </span>
  );
}

/** Os outros filtros Starfil do veículo, só os códigos. */
function Others({ list }: { list: OtherFilter[] }) {
  if (!list.length) return null;
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
      <span className="text-muted">Filtros compatíveis:</span>
      {list.map((o) => (
        <OtherCode key={o.slug + o.type} f={o} />
      ))}
    </div>
  );
}

/**
 * Aplicações do produto: uma tabela por montadora (cartões no celular) e
 * campo para filtrar. As montadoras vêm sempre recolhidas (pedido do
 * Leandro); ao filtrar, as que têm resultado abrem.
 */
export function ApplicationsList({ groups }: { groups: AppGroup[] }) {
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
                      <Fragment key={j}>
                        {/* Zebra por veículo: a linha "Filtros compatíveis" acompanha a do veículo */}
                        <tr className={`border-t border-line align-top ${j % 2 ? "bg-[#f9f8f5]" : ""}`}>
                          <td className="px-4 pt-2 pb-2 font-medium">{r.model}</td>
                          <td className="px-4 py-2">{r.engine ?? "–"}</td>
                          <td className="px-4 py-2 text-muted">{r.version || "–"}</td>
                          <td className="whitespace-nowrap px-4 py-2">{r.years}</td>
                          <td className="px-4 py-2 text-muted">{r.segment}</td>
                        </tr>
                        {r.others.length > 0 && (
                          <tr className={j % 2 ? "bg-[#f9f8f5]" : ""}>
                            <td colSpan={5} className="px-4 pb-2.5 pt-0">
                              <Others list={r.others} />
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    ))}
                  </tbody>
                </table>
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
                      <Others list={r.others} />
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
