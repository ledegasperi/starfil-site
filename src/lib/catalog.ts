import "server-only";
import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  applications,
  crossReferences,
  kitItems,
  manufacturers,
  productImages,
  productSpecs,
  products,
  vehicles,
} from "@/db/schema";
import { normalizeCode } from "@/lib/codes";
import { POSITION_ORDER, SEGMENTS, type Position, type Segment } from "@/lib/labels";

const SEGMENT_ORDER = Object.keys(SEGMENTS) as Segment[];

export type CodeMatch = {
  productId: number;
  code: string;
  slug: string;
  position: Position | null;
  status: string;
  /** Código digitado que encontrou o produto (Starfil ou de outra marca). */
  matchedCode: string;
  matchedBrand: string | null; // null = código Starfil
  exact: boolean;
  /** Casou por "começa com" ou "contém", não só por semelhança. */
  partial: boolean;
  line: string | null;
  /** Texto de aplicação (ABC), para diferenciar filtros com o mesmo código de concorrente. */
  summary: string | null;
};

/**
 * Busca um código Starfil ou de outra marca. Ordem: igual, começa com,
 * contém, parecido (pg_trgm, tolera erro de digitação).
 */
export async function searchCode(input: string, limit = 20): Promise<CodeMatch[]> {
  const q = normalizeCode(input);
  if (q.length < 2) return [];
  const like = `%${q}%`;
  const rows = await db.execute<{
    product_id: number;
    code: string;
    slug: string;
    position: Position | null;
    status: string;
    matched_code: string;
    matched_brand: string | null;
    rank: number;
    line: string | null;
    summary: string | null;
  }>(sql`
    with hits as (
      select p.id as product_id, p.code as matched_code, null::text as matched_brand, p.code_norm as norm
      from ${products} p
      where p.code_norm like ${like} or p.code_norm % ${q}
      union all
      select c.product_id, c.code, c.brand, c.code_norm
      from ${crossReferences} c
      where c.code_norm like ${like} or c.code_norm % ${q}
    )
    select distinct on (p.id)
      p.id as product_id, p.code, p.slug, p.position, p.status, p.line,
      p.application_summary as summary,
      h.matched_code, h.matched_brand,
      case when h.norm = ${q} then 3
           when h.norm like ${q + "%"} then 2
           when h.norm like ${like} then 1
           else 0 end + similarity(h.norm, ${q}) as rank
    from hits h join ${products} p on p.id = h.product_id
    order by p.id, rank desc, (h.matched_brand is null) desc
  `);
  return [...rows]
    .sort((a, b) => b.rank - a.rank || a.code.localeCompare(b.code))
    .slice(0, limit)
    .map((r) => ({
      productId: r.product_id,
      code: r.code,
      slug: r.slug,
      position: r.position,
      status: r.status,
      matchedCode: r.matched_code,
      matchedBrand: r.matched_brand,
      exact: r.rank >= 3,
      partial: r.rank >= 1,
      line: r.line,
      summary: r.summary,
    }));
}

export type TextMatch = {
  productId: number;
  code: string;
  slug: string;
  position: Position | null;
  status: string;
  /** Texto de aplicação da base ABC, quando a busca casou com ele. */
  summary: string | null;
  /** Veículo cadastrado que casou com a busca, quando houver. */
  vehicle: string | null;
  /** Hash da foto principal, para a prévia ao passar o mouse. */
  image: string | null;
};

/** Palavras da busca, sem acento e em minúsculas, prontas para regex do Postgres. */
export function textTokens(input: string): string[] {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split(/[\s,;:()]+/)
    .map((t) => t.replace(/^[.\-/]+|[.\-/]+$/g, ""))
    .filter((t) => t.length > 0 && /[a-z0-9]/.test(t))
    .slice(0, 8)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
}

/**
 * Busca por texto de aplicação ("C3 1.2", "Scania 124"): casa todas as palavras
 * no texto livre da base ABC ou num veículo cadastrado (montadora, modelo, motor).
 * Serve para os filtros que ainda não têm aplicação estruturada.
 */
export async function searchApplicationText(input: string, limit = 30): Promise<TextMatch[]> {
  const tokens = textTokens(input);
  if (!tokens.length || !tokens.some((t) => /[a-z]/.test(t))) return [];
  const all = (expr: ReturnType<typeof sql>) =>
    sql.join(
      tokens.map((t) => sql`${expr} ~ ${"\\m" + t + "\\M"}`),
      sql` and `,
    );
  const summaryText = sql`unaccent(lower(coalesce(p.application_summary, '')))`;
  const vehicleText = sql`unaccent(lower(m.name || ' ' || v.model || ' ' || coalesce(v.engine, '') || ' ' || coalesce(v.version, '')))`;
  const rows = await db.execute<{
    product_id: number;
    code: string;
    slug: string;
    position: Position | null;
    status: string;
    summary: string | null;
    vehicle: string | null;
    image: string | null;
  }>(sql`
    select p.id as product_id, p.code, p.slug, p.position, p.status,
      (select i.hash from ${productImages} i where i.product_id = p.id and i.kind = 'foto' order by i.sort limit 1) as image,
      case when ${all(summaryText)} then p.application_summary end as summary,
      (select m.name || ' ' || v.model || coalesce(' ' || v.engine, '')
         from ${applications} a
         join ${vehicles} v on v.id = a.vehicle_id
         join ${manufacturers} m on m.id = v.manufacturer_id
        where a.product_id = p.id and ${all(vehicleText)}
        limit 1) as vehicle
    from ${products} p
    where ${all(summaryText)}
       or exists (
         select 1 from ${applications} a
         join ${vehicles} v on v.id = a.vehicle_id
         join ${manufacturers} m on m.id = v.manufacturer_id
        where a.product_id = p.id and ${all(vehicleText)})
    order by p.code
    limit ${limit}
  `);
  return [...rows].map((r) => ({
    productId: r.product_id,
    code: r.code,
    slug: r.slug,
    position: r.position,
    status: r.status,
    image: r.image,
    summary: r.summary,
    vehicle: r.vehicle,
  }));
}

export async function getProductBySlug(slug: string) {
  const [product] = await db.select().from(products).where(eq(products.slug, slug)).limit(1);
  if (!product) return null;
  const [specs, refs, images, apps, replacement] = await Promise.all([
    db.select().from(productSpecs).where(eq(productSpecs.productId, product.id)).orderBy(asc(productSpecs.sort)),
    db
      .select()
      .from(crossReferences)
      .where(eq(crossReferences.productId, product.id))
      .orderBy(asc(crossReferences.isOriginal), asc(crossReferences.brand), asc(crossReferences.code)),
    db.select().from(productImages).where(eq(productImages.productId, product.id)).orderBy(asc(productImages.sort)),
    db
      .select({
        segment: vehicles.segment,
        manufacturer: manufacturers.name,
        manufacturerSlug: manufacturers.slug,
        model: vehicles.model,
        modelSlug: vehicles.modelSlug,
        engine: vehicles.engine,
        version: vehicles.version,
        fuel: vehicles.fuel,
        yearFrom: vehicles.yearFrom,
        monthFrom: vehicles.monthFrom,
        yearTo: vehicles.yearTo,
        monthTo: vehicles.monthTo,
        position: applications.position,
        // Os outros filtros Starfil do mesmo veículo
        others: sql<{ code: string; slug: string; position: Position; image: string | null }[] | null>`(
          select json_agg(json_build_object('code', p2.code, 'slug', p2.slug, 'position', a2.position,
            'image', (select i.hash from ${productImages} i where i.product_id = p2.id and i.kind = 'foto' order by i.sort limit 1))
            order by a2.position, p2.code_norm)
          from ${applications} a2 join ${products} p2 on p2.id = a2.product_id
          where a2.vehicle_id = ${vehicles.id} and a2.product_id <> ${product.id})`,
      })
      .from(applications)
      .innerJoin(vehicles, eq(vehicles.id, applications.vehicleId))
      .innerJoin(manufacturers, eq(manufacturers.id, vehicles.manufacturerId))
      .where(eq(applications.productId, product.id))
      .orderBy(asc(manufacturers.name), asc(vehicles.model), asc(vehicles.yearFrom)),
    product.replacedById
      ? db.select({ code: products.code, slug: products.slug }).from(products).where(eq(products.id, product.replacedById))
      : Promise.resolve([]),
  ]);
  const [kitParts, kits] = await Promise.all([
    getKitParts(product.id),
    db
      .select({ code: products.code, slug: products.slug })
      .from(kitItems)
      .innerJoin(products, eq(products.id, kitItems.kitId))
      .where(eq(kitItems.componentId, product.id))
      .orderBy(asc(products.code)),
  ]);
  return { product, specs, refs, images, applications: apps, replacement: replacement[0] ?? null, kitParts, kits };
}

/** Filtros de um kit, cada um com as próprias especificações e equivalências. */
async function getKitParts(kitId: number) {
  const parts = await db
    .select({ id: products.id, code: products.code, slug: products.slug, position: products.position, role: kitItems.role })
    .from(kitItems)
    .innerJoin(products, eq(products.id, kitItems.componentId))
    .where(eq(kitItems.kitId, kitId))
    .orderBy(asc(kitItems.sort));
  return Promise.all(
    parts.map(async (p) => ({
      ...p,
      specs: await db.select().from(productSpecs).where(eq(productSpecs.productId, p.id)).orderBy(asc(productSpecs.sort)),
      refs: await db
        .select()
        .from(crossReferences)
        .where(eq(crossReferences.productId, p.id))
        .orderBy(asc(crossReferences.isOriginal), asc(crossReferences.brand), asc(crossReferences.code)),
    })),
  );
}

export async function listProductSlugs() {
  return db.select({ slug: products.slug, updatedAt: products.updatedAt }).from(products);
}

export async function listProductsByPosition(position: Position) {
  return db
    .select({
      code: products.code,
      slug: products.slug,
      status: products.status,
      vehicles: sql<number>`(select count(*)::int from ${applications} a where a.product_id = "products"."id")`,
      // Alguns veículos, para a linha da lista; sem veículo cadastrado, usa o texto da ABC
      sample: sql<string | null>`(select string_agg(x.name, ', ') from (
          select distinct m.name || ' ' || v.model as name from ${applications} a
          join ${vehicles} v on v.id = a.vehicle_id join ${manufacturers} m on m.id = v.manufacturer_id
          where a.product_id = "products"."id" order by 1 limit 4) x)`,
      summary: products.applicationSummary,
      line: products.line,
      image: sql<string | null>`(select i.hash from ${productImages} i where i.product_id = "products"."id" and i.kind = 'foto' order by i.sort limit 1)`,
      // Montadoras dos números originais (sem a genérica "Montadora"); o kit
      // usa as dos filtros que o compõem
      makers: sql<string[] | null>`(select array_agg(distinct r.brand) from ${crossReferences} r
          where (r.product_id = "products"."id"
                 or r.product_id in (select k.component_id from ${kitItems} k where k.kit_id = "products"."id"))
            and r.is_original and r.brand <> 'Montadora')`,
    })
    .from(products)
    .where(eq(products.position, position))
    .orderBy(asc(products.codeNorm));
}

// ---------- Busca por veículo (cascata) ----------

export type VehicleFilter = {
  segment?: Segment;
  manufacturer?: string; // slug
  model?: string; // slug
  year?: number;
  engine?: string;
};

function vehicleWhere(f: VehicleFilter) {
  const conds = [];
  if (f.segment) conds.push(eq(vehicles.segment, f.segment));
  if (f.manufacturer) conds.push(eq(manufacturers.slug, f.manufacturer));
  if (f.model) conds.push(eq(vehicles.modelSlug, f.model));
  if (f.year)
    conds.push(
      sql`(${vehicles.yearFrom} is null or ${vehicles.yearFrom} <= ${f.year}) and (${vehicles.yearTo} is null or ${vehicles.yearTo} >= ${f.year})`,
    );
  if (f.engine) conds.push(eq(vehicles.engine, f.engine));
  return conds.length ? and(...conds) : undefined;
}

/** Opções de cada lista da cascata, só com o que tem filtro cadastrado. */
export async function vehicleOptions(f: VehicleFilter) {
  const hasApps = sql`exists (select 1 from ${applications} a where a.vehicle_id = ${vehicles.id})`;
  const segs = await db.selectDistinct({ segment: vehicles.segment }).from(vehicles).where(hasApps);
  const segments = SEGMENT_ORDER.filter((s) => segs.some((r) => r.segment === s));

  // Sem linha escolhida a montadora ainda não aparece
  const mfrs = f.segment
    ? await db
        .selectDistinct({ value: manufacturers.slug, label: manufacturers.name })
        .from(vehicles)
        .innerJoin(manufacturers, eq(manufacturers.id, vehicles.manufacturerId))
        .where(and(vehicleWhere({ segment: f.segment }), hasApps))
        .orderBy(asc(manufacturers.name))
    : [];

  const models = f.manufacturer
    ? await db
        .selectDistinct({ value: vehicles.modelSlug, label: vehicles.model })
        .from(vehicles)
        .innerJoin(manufacturers, eq(manufacturers.id, vehicles.manufacturerId))
        .where(and(vehicleWhere({ segment: f.segment, manufacturer: f.manufacturer }), hasApps))
        .orderBy(asc(vehicles.model))
    : [];

  let years: number[] = [];
  let engines: string[] = [];
  if (f.manufacturer && f.model) {
    const scope = and(vehicleWhere({ segment: f.segment, manufacturer: f.manufacturer, model: f.model }), hasApps);
    const ranges = await db
      .select({ from: vehicles.yearFrom, to: vehicles.yearTo })
      .from(vehicles)
      .innerJoin(manufacturers, eq(manufacturers.id, vehicles.manufacturerId))
      .where(scope);
    // Só os anos cobertos por alguma aplicação; faixa sem início conta a partir do menor ano conhecido.
    const thisYear = new Date().getFullYear();
    const known = ranges.flatMap((r) => [r.from, r.to]).filter((y): y is number => y != null);
    const floor = known.length ? Math.min(...known) : thisYear;
    const set = new Set<number>();
    for (const r of ranges) {
      if (r.from == null && r.to == null) continue;
      for (let y = r.from ?? floor; y <= (r.to ?? thisYear); y++) set.add(y);
    }
    years = [...set].sort((a, b) => b - a);
    const eng = await db
      .selectDistinct({ engine: vehicles.engine })
      .from(vehicles)
      .innerJoin(manufacturers, eq(manufacturers.id, vehicles.manufacturerId))
      .where(and(vehicleWhere({ ...f, engine: undefined }), hasApps))
      .orderBy(asc(vehicles.engine));
    engines = eng.map((e) => e.engine).filter((e): e is string => !!e);
  }
  return { segments, manufacturers: mfrs, models: dedupeModels(models), years, engines };
}

function dedupeModels(rows: { value: string; label: string }[]) {
  const seen = new Map<string, string>();
  for (const r of rows) if (!seen.has(r.value)) seen.set(r.value, r.label);
  return [...seen].map(([value, label]) => ({ value, label }));
}

/** Veículos que batem com o filtro, cada um com seus filtros Starfil. */
export async function findVehicles(f: VehicleFilter, limit = 200) {
  const rows = await db
    .select({
      vehicleId: vehicles.id,
      segment: vehicles.segment,
      manufacturer: manufacturers.name,
      model: vehicles.model,
      engine: vehicles.engine,
      version: vehicles.version,
      fuel: vehicles.fuel,
      yearFrom: vehicles.yearFrom,
      monthFrom: vehicles.monthFrom,
      yearTo: vehicles.yearTo,
      monthTo: vehicles.monthTo,
      cabinFilterLocation: vehicles.cabinFilterLocation,
      position: applications.position,
      code: products.code,
      slug: products.slug,
      status: products.status,
      image: sql<string | null>`(select i.hash from ${productImages} i where i.product_id = ${products.id} and i.kind = 'foto' order by i.sort limit 1)`,
    })
    .from(vehicles)
    .innerJoin(manufacturers, eq(manufacturers.id, vehicles.manufacturerId))
    .leftJoin(applications, eq(applications.vehicleId, vehicles.id))
    .leftJoin(products, eq(products.id, applications.productId))
    .where(vehicleWhere(f))
    .orderBy(asc(manufacturers.name), asc(vehicles.model), asc(vehicles.engine), asc(vehicles.yearFrom), asc(vehicles.id))
    .limit(limit * 8);

  type V = Omit<(typeof rows)[number], "position" | "code" | "slug" | "status" | "image"> & {
    filters: { position: Position; code: string; slug: string; status: string; image: string | null }[];
  };
  const byId = new Map<number, V>();
  for (const r of rows) {
    const { position, code, slug, status, image, ...v } = r;
    const entry = byId.get(v.vehicleId) ?? { ...v, filters: [] };
    if (position && code && slug && status) entry.filters.push({ position, code, slug, status, image });
    byId.set(v.vehicleId, entry);
  }
  return mergeGenericVersions([...byId.values()]).slice(0, limit);
}

/**
 * O mesmo veículo pode vir em duas linhas: uma sem versão (ex.: só o filtro de
 * cabine) e outra com versão ("Mecânico", com ar e combustível). O filtro da
 * linha sem versão vale para todas as versões: entra no cartão de cada versão
 * (só nos tipos que ela ainda não tem) e o cartão sem versão some.
 */
export function mergeGenericVersions<
  V extends {
    segment: string;
    manufacturer: string;
    model: string;
    engine: string | null;
    version: string | null;
    fuel: string | null;
    yearFrom: number | null;
    monthFrom: number | null;
    yearTo: number | null;
    monthTo: number | null;
    filters: { position: Position; code: string }[];
  },
>(list: V[]): V[] {
  const norm = (x: string | null) => (x ?? "").trim().toLowerCase();
  const key = (v: V) => [v.segment, norm(v.manufacturer), norm(v.model), norm(v.engine), v.yearFrom, v.monthFrom, v.yearTo, v.monthTo].join("|");
  const groups = new Map<string, V[]>();
  for (const v of list) groups.set(key(v), [...(groups.get(key(v)) ?? []), v]);
  const drop = new Set<V>();
  for (const g of groups.values()) {
    const generic = g.filter((v) => !norm(v.version) && !norm(v.fuel));
    const specific = g.filter((v) => !generic.includes(v));
    if (!generic.length || !specific.length) continue;
    for (const gen of generic) {
      for (const sp of specific) {
        const have = new Set(sp.filters.map((f) => f.position));
        for (const f of gen.filters) if (!have.has(f.position) && !sp.filters.some((x) => x.code === f.code)) sp.filters.push(f);
      }
      drop.add(gen);
    }
  }
  return list.filter((v) => !drop.has(v));
}

export async function catalogStats() {
  const [r] = await db.execute<{ products: number; vehicles: number; applications: number }>(sql`
    select (select count(*)::int from ${products}) as products,
           (select count(*)::int from ${vehicles}) as vehicles,
           (select count(*)::int from ${applications}) as applications
  `);
  return r;
}

/** Tipos com pelo menos um filtro, na ordem de exibição, com a contagem. */
export async function positionsWithProducts() {
  const rows = await db
    .select({ position: products.position, n: sql<number>`count(*)::int` })
    .from(products)
    .where(sql`${products.position} is not null`)
    .groupBy(products.position);
  const count = new Map(rows.map((r) => [r.position as Position, r.n]));
  return POSITION_ORDER.filter((p) => (count.get(p) ?? 0) > 0).map((p) => ({ position: p, count: count.get(p)! }));
}

/** Filtros marcados como lançamento (status "lancamento"), mais recentes primeiro. */
export async function listLaunches() {
  return db
    .select({
      code: products.code,
      slug: products.slug,
      position: products.position,
      image: sql<string | null>`(select i.hash from ${productImages} i where i.product_id = "products"."id" and i.kind = 'foto' order by i.sort limit 1)`,
    })
    .from(products)
    .where(eq(products.status, "lancamento"))
    .orderBy(sql`${products.updatedAt} desc`, asc(products.codeNorm));
}
