import "server-only";
import { inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { imports, vehicles } from "@/db/schema";
import type { Segment } from "@/lib/labels";

/**
 * Limpeza do catálogo (Admin → Conferência):
 * - junta veículos repetidos com outra grafia: mesma linha, montadora, modelo,
 *   motor, ano inicial, ano final e versão, comparando só letras e números. Fica o que tem
 *   mais filtros; os filtros dos outros passam para ele e os campos vazios
 *   dele são completados com os dos outros (o ano final não: vazio é "até hoje").
 * - remove veículos sem nenhum filtro.
 * Veículos parecidos em linhas diferentes (ex.: caminhão e industrial) ou com
 * ano final diferente não são juntados: podem estar certos (outra geração).
 */

export type DupVehicle = {
  id: number;
  segment: Segment;
  manufacturer: string;
  model: string;
  engine: string | null;
  version: string | null;
  fuel: string | null;
  yearFrom: number | null;
  yearTo: number | null;
  apps: number;
  codes: string | null;
};

const N = (col: string) => sql.raw(`upper(regexp_replace(coalesce(${col}, ''), '[^A-Za-z0-9]', '', 'g'))`);

export async function cleanupPreview() {
  const rows = await db.execute<DupVehicle & { grp: string }>(sql`
    with k as (
      select v.id, v.segment || '|' || v.manufacturer_id || '|' || ${N("v.model")} || '|' || ${N("v.engine")} || '|' || coalesce(v.year_from::text, '') || '|' || coalesce(v.year_to::text, '') || '|' || ${N("v.version")} as grp
      from vehicles v
    ), g as (select grp from k group by grp having count(*) > 1)
    select k.grp, v.id, v.segment, m.name as manufacturer, v.model, v.engine, v.version, v.fuel, v.year_from as "yearFrom", v.year_to as "yearTo",
      (select count(*)::int from applications a where a.vehicle_id = v.id) as apps,
      (select string_agg(p.code, ' ' order by p.code) from applications a join products p on p.id = a.product_id where a.vehicle_id = v.id) as codes
    from k join g using (grp) join vehicles v on v.id = k.id join manufacturers m on m.id = v.manufacturer_id
    order by m.name, v.model, k.grp, apps desc, v.id
  `);
  const groups = new Map<string, DupVehicle[]>();
  for (const { grp, ...v } of rows) groups.set(grp, [...(groups.get(grp) ?? []), v]);
  const empty = await db.execute<DupVehicle>(sql`
    select v.id, v.segment, m.name as manufacturer, v.model, v.engine, v.version, v.fuel, v.year_from as "yearFrom", v.year_to as "yearTo", 0 as apps, null as codes
    from vehicles v join manufacturers m on m.id = v.manufacturer_id
    where not exists (select 1 from applications a where a.vehicle_id = v.id)
    order by m.name, v.model
  `);
  const list = [...groups.values()];
  // Parecidos que ficam separados: mesma linha e início, mas outro ano final
  const [{ sameStart }] = await db.execute<{ sameStart: number }>(sql`
    select coalesce(sum(n - 1), 0)::int as "sameStart" from (
      select count(*) as n from vehicles
      group by segment, manufacturer_id, ${N("model")}, ${N("engine")}, year_from, ${N("version")}
      having count(*) > 1) g
  `);
  return {
    groups: list,
    merged: list.reduce((n, g) => n + g.length - 1, 0),
    empty: [...empty],
    differentEnd: sameStart - list.reduce((n, g) => n + g.length - 1, 0),
  };
}

export async function runCleanup(userId: number) {
  const preview = await cleanupPreview();
  return db.transaction(async (tx) => {
    let moved = 0;
    const drop: number[] = [];
    for (const g of preview.groups) {
      // O primeiro de cada grupo é o que tem mais filtros
      const [keep, ...others] = g;
      const ids = others.map((o) => o.id);
      const r = await tx.execute<{ id: number }>(sql`
        insert into applications (vehicle_id, product_id, position)
        select ${keep.id}, a.product_id, a.position from applications a
        where a.vehicle_id in (${sql.join(ids.map((id) => sql`${id}`), sql`, `)})
          and not exists (select 1 from applications b where b.vehicle_id = ${keep.id} and b.product_id = a.product_id)
        on conflict do nothing
        returning id
      `);
      moved += r.length;
      // Completa os campos vazios do que fica com os dos outros
      await tx.execute(sql`
        update vehicles k set
          engine = coalesce(k.engine, o.engine), version = coalesce(k.version, o.version), fuel = coalesce(k.fuel, o.fuel),
          month_from = coalesce(k.month_from, o.month_from),
          cabin_filter_location = coalesce(k.cabin_filter_location, o.cabin_filter_location)
        from (select max(engine) engine, max(version) version, max(fuel) fuel, max(month_from) month_from,
                     max(cabin_filter_location) cabin_filter_location
              from vehicles where id in (${sql.join(ids.map((id) => sql`${id}`), sql`, `)})) o
        where k.id = ${keep.id}
      `);
      drop.push(...ids);
    }
    drop.push(...preview.empty.map((v) => v.id));
    for (let i = 0; i < drop.length; i += 1000) await tx.delete(vehicles).where(inArray(vehicles.id, drop.slice(i, i + 1000)));
    // Fica registrado no histórico
    await tx.insert(imports).values({
      fileName: "Limpeza (Conferência)",
      kind: "limpeza",
      mode: "upsert",
      userId,
      stats: { merged: preview.merged, groups: preview.groups.length, empty: preview.empty.length, moved },
      warnings: [],
    });
    return { merged: preview.merged, groups: preview.groups.length, empty: preview.empty.length, moved };
  });
}
