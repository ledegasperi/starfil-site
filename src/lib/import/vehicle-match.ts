import type { Position, Segment } from "@/lib/labels";

/**
 * Casa os veículos de uma planilha de aplicações com os que já estão no site,
 * para não duplicar quando a mesma frota vem de outra fonte com outra grafia
 * (versão, combustível ou mês diferentes).
 *
 * 1. Igual em tudo (a chave exata do importador).
 * 2. Mesma montadora, modelo, motor, ano inicial e versão.
 * 3. Mesma montadora, modelo, motor e ano inicial: vale para todas as versões
 *    que o site tiver (a planilha não detalha a versão).
 * Modelo e motor são comparados só por letras e números ("OF 1418" = "OF1418").
 */

export type ExistingVehicle = {
  id: number;
  segment: Segment;
  manufacturerId: number;
  model: string;
  engine: string | null;
  version: string | null;
  yearFrom: number | null;
  exactKey: string;
};

export type SheetVehicle = {
  manufacturerId: number | null;
  model: string;
  engine: string | null;
  version: string | null;
  yearFrom: number | null;
  exactKey: string | null;
};

const n = (s: string | null | undefined) =>
  (s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");

const baseKey = (v: { manufacturerId: number; model: string; engine: string | null; yearFrom: number | null }) =>
  `${v.manufacturerId}|${n(v.model)}|${n(v.engine)}|${v.yearFrom ?? ""}`;

export function buildVehicleIndex(list: ExistingVehicle[]) {
  const exact = new Map<string, number>();
  const withVersion = new Map<string, number[]>();
  const base = new Map<string, number[]>();
  for (const v of list) {
    exact.set(v.exactKey, v.id);
    const b = baseKey(v);
    const bv = `${b}|${n(v.version)}`;
    withVersion.set(bv, [...(withVersion.get(bv) ?? []), v.id]);
    base.set(b, [...(base.get(b) ?? []), v.id]);
  }
  return {
    /** Ids dos veículos do site que correspondem à linha (vazio = veículo novo). */
    match(v: SheetVehicle): number[] {
      if (v.manufacturerId == null) return [];
      if (v.exactKey && exact.has(v.exactKey)) return [exact.get(v.exactKey)!];
      const b = baseKey({ ...v, manufacturerId: v.manufacturerId });
      return withVersion.get(`${b}|${n(v.version)}`) ?? base.get(b) ?? [];
    },
  };
}

export type ExistingApp = { vehicleId: number; productId: number; position: Position };
export type SheetFilter = { productId: number; position: Position };

/** Diferença de um veículo: o que a planilha traz a mais e os tipos em que os códigos não batem. */
export function diffFilters(sheet: SheetFilter[], existing: ExistingApp[]) {
  const have = new Set(existing.map((a) => a.productId));
  const added = sheet.filter((f) => !have.has(f.productId)).length;
  const sheetPos = new Map<Position, Set<number>>();
  for (const f of sheet) sheetPos.set(f.position, (sheetPos.get(f.position) ?? new Set()).add(f.productId));
  const dbPos = new Map<Position, Set<number>>();
  for (const a of existing) dbPos.set(a.position, (dbPos.get(a.position) ?? new Set()).add(a.productId));
  let conflicts = 0;
  for (const [p, codes] of sheetPos) {
    const other = dbPos.get(p);
    // O mesmo código em outro tipo (ex.: FH36 em direção x hidráulico) não é conflito
    if (other && [...other].some((id) => !codes.has(id)) && [...codes].some((id) => !other.has(id) && !have.has(id))) conflicts++;
  }
  const missing = existing.filter((a) => !sheet.some((f) => f.productId === a.productId)).length;
  return { added, conflicts, missing };
}
