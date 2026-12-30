import Link from "next/link";
import type { Position } from "@/lib/labels";
import { PhotoHover } from "./photo-hover";

/**
 * Aplicações em colunas: uma coluna por tipo de filtro, como nas planilhas da
 * Starfil. Só aparecem as colunas que algum veículo da lista usa. Direção e
 * hidráulico dividem a coluna (o mesmo FH36 vem cadastrado nos dois tipos).
 */

export type RowFilter = { code: string; slug: string; position: Position; image: string | null; current?: boolean; outOfLine?: boolean };

export const COLUMNS: { key: string; label: string; long: string; positions: Position[] }[] = [
  { key: "ar", label: "Ar", long: "Filtro de ar", positions: ["ar_primario"] },
  { key: "seg", label: "Segurança", long: "Ar de segurança", positions: ["ar_seguranca"] },
  { key: "kit", label: "Kit", long: "Kit", positions: ["kit"] },
  { key: "cab", label: "Cabine", long: "Cabine", positions: ["ar_cabine"] },
  { key: "oleo", label: "Óleo", long: "Óleo", positions: ["lubrificante"] },
  { key: "comb", label: "Combustível", long: "Combustível", positions: ["combustivel"] },
  { key: "hid", label: "Direção / hidráulico", long: "Direção / hidráulico", positions: ["direcao", "hidraulico"] },
  { key: "outros", label: "Outros", long: "Outros", positions: ["separador_agua", "secador_freio", "separador_ar_oleo"] },
];

export const columnOf = (p: Position) => COLUMNS.find((c) => c.positions.includes(p))!;

/** Colunas que algum veículo da lista usa, na ordem fixa. */
export function usedColumns(rows: { filters: RowFilter[] }[]) {
  const used = new Set(rows.flatMap((r) => r.filters.map((f) => columnOf(f.position).key)));
  return COLUMNS.filter((c) => used.has(c.key));
}

export function cellFilters(filters: RowFilter[], key: string) {
  const seen = new Set<string>();
  return filters.filter((f) => columnOf(f.position).key === key && !seen.has(f.slug) && seen.add(f.slug));
}

/** Código com quebra permitida depois da barra (FPA195/KIT → FPA195/ KIT), para caber em colunas estreitas. */
function Code({ code }: { code: string }) {
  const parts = code.split("/");
  return parts.map((p, i) => (
    <span key={i}>
      {p}
      {i < parts.length - 1 && (
        <>
          /<wbr />
        </>
      )}
    </span>
  ));
}

export function FilterCode({ f, caption }: { f: RowFilter; caption?: string }) {
  if (f.current)
    return (
      <span className="font-display font-bold text-brand" title="Este filtro">
        <Code code={f.code} />
      </span>
    );
  return (
    <PhotoHover image={f.image} caption={caption}>
      <Link
        href={`/produto/${f.slug}`}
        className={`font-display font-bold no-underline hover:text-brand hover:underline ${f.outOfLine ? "text-muted line-through" : "text-ink"}`}
      >
        <Code code={f.code} />
      </Link>
    </PhotoHover>
  );
}

/** Célula da tabela: códigos um embaixo do outro. */
export function FilterCell({ filters, col, highlight }: { filters: RowFilter[]; col: (typeof COLUMNS)[number]; highlight?: boolean }) {
  const list = cellFilters(filters, col.key);
  return (
    <td className={`px-2.5 py-2 align-top text-[15px] ${highlight ? "bg-brand/[0.06]" : ""}`}>
      {list.length ? (
        <span className="flex flex-col gap-0.5">
          {list.map((f) => (
            <FilterCode key={f.slug} f={f} caption={col.long} />
          ))}
        </span>
      ) : (
        <span className="text-[#c9c5bc]">–</span>
      )}
    </td>
  );
}

/** Celular: tipo ao lado do código. */
export function FilterLines({ filters }: { filters: RowFilter[] }) {
  const cols = COLUMNS.filter((c) => cellFilters(filters, c.key).length);
  if (!cols.length) return null;
  return (
    <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-sm">
      {cols.map((c) => (
        <div key={c.key} className="contents">
          <dt className="text-muted">{c.long}</dt>
          <dd className="flex flex-wrap gap-x-3">
            {cellFilters(filters, c.key).map((f) => (
              <FilterCode key={f.slug} f={f} caption={c.long} />
            ))}
          </dd>
        </div>
      ))}
    </dl>
  );
}
