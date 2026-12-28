import { and, eq, inArray, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  applications,
  crossReferences,
  imports,
  kitItems,
  manufacturerAliases,
  manufacturers,
  products,
  productSpecs,
  vehicles,
} from "@/db/schema";
import { normalizeCode, OLD_CODE_BRAND, productSlug, slugify } from "@/lib/codes";
import type { Position } from "@/lib/labels";
import type { EquivResult } from "./equivalences";
import type { LegacyResult } from "./legacy";
import type { ProductSheetResult } from "./products-sheet";
import { buildVehicleIndex, diffFilters, type ExistingApp } from "./vehicle-match";

const CHUNK = 1000;

function chunks<T>(arr: T[], size = CHUNK): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Produtos de exemplo da planilha-modelo (EX001...) que tenham entrado por engano. */
async function deleteExampleProducts(tx: Tx) {
  await tx.delete(products).where(sql`${products.code} ~* '^EX[0-9]{3}$'`);
}

export type ApplyOptions = { fileName: string; userId?: number | null };

/**
 * replace: a planilha é o catálogo inteiro e substitui todas as aplicações.
 * merge: substitui as aplicações dos filtros que estão nela e mantém as dos
 * outros (usado pela base geral, que traz a frota inteira de cada filtro).
 * update (sobrescrever): casa cada linha com o veículo que já existe; nos tipos
 * de filtro que a linha preenche, os códigos da planilha substituem os do site.
 * Os tipos que a linha deixa vazios ficam como estão.
 * add (não sobrescrever): casa os veículos do mesmo jeito, não apaga nada e só
 * soma os filtros que o veículo ainda não tem.
 */
export type LegacyMode = "replace" | "merge" | "update" | "add";

/**
 * Quantos códigos do arquivo já existem no site e com que dados, para a
 * conferência perguntar se eles devem ser sobrescritos.
 */
export async function existingSummary(codes: string[]) {
  const norms = [...new Set(codes.map(normalizeCode).filter(Boolean))];
  const out = { total: norms.length, existing: 0, withApplications: 0, withRefs: 0, withSpecs: 0 };
  for (const part of chunks(norms)) {
    const [r] = await db
      .select({
        existing: sql<number>`count(*)::int`,
        withApplications: sql<number>`count(*) filter (where exists (select 1 from ${applications} a where a.product_id = "products"."id"))::int`,
        withRefs: sql<number>`count(*) filter (where exists (select 1 from ${crossReferences} r where r.product_id = "products"."id" and r.brand <> ${OLD_CODE_BRAND}))::int`,
        withSpecs: sql<number>`count(*) filter (where exists (select 1 from ${productSpecs} s where s.product_id = "products"."id"))::int`,
      })
      .from(products)
      .where(inArray(products.codeNorm, part));
    out.existing += r.existing;
    out.withApplications += r.withApplications;
    out.withRefs += r.withRefs;
    out.withSpecs += r.withSpecs;
  }
  return out;
}

/** Mesmo veículo (montadora, modelo, motor, versão, anos...) = mesma linha no banco. */
function vehicleKey(v: {
  segment: string;
  manufacturerId: number;
  modelSlug: string;
  engine: string | null;
  version: string | null;
  fuel: string | null;
  yearFrom: number | null;
  monthFrom: number | null;
  yearTo: number | null;
  monthTo: number | null;
  cabinFilterLocation: string | null;
}) {
  const t = (x: string | null) => (x ?? "").trim().toLowerCase();
  return [v.segment, v.manufacturerId, v.modelSlug, t(v.engine), t(v.version), t(v.fuel), v.yearFrom, v.monthFrom, v.yearTo, v.monthTo, t(v.cabinFilterLocation)].join("|");
}

/**
 * Grava a planilha de aplicações no banco, numa transação só: ou entra tudo
 * ou nada. Veículos e aplicações são substituídos por completo (a planilha
 * legada é sempre o catálogo inteiro); produtos são criados ou mantidos, e
 * os que ainda não tinham posição recebem a mais frequente na planilha.
 */
export async function applyLegacyImport(parsed: LegacyResult, opts: ApplyOptions & { mode?: LegacyMode }) {
  const mode = opts.mode ?? "replace";
  return db.transaction(async (tx) => {
    const [imp] = await tx
      .insert(imports)
      .values({
        fileName: opts.fileName,
        kind: "legado",
        mode,
        userId: opts.userId ?? null,
        stats: parsed.stats,
        warnings: parsed.issues,
      })
      .returning({ id: imports.id });

    // 1. Montadoras (respeitando apelidos cadastrados no admin)
    const aliasRows = await tx
      .select({ alias: manufacturerAliases.alias, id: manufacturerAliases.manufacturerId })
      .from(manufacturerAliases);
    const aliasMap = new Map(aliasRows.map((a) => [slugify(a.alias), a.id]));
    const names = [...new Set(parsed.vehicles.map((v) => v.manufacturer))];
    const mfrIdBySlug = new Map<string, number>();
    for (const part of chunks(names.filter((n) => !aliasMap.has(slugify(n))))) {
      if (!part.length) continue;
      await tx
        .insert(manufacturers)
        .values(part.map((name) => ({ name, slug: slugify(name) })))
        .onConflictDoNothing();
    }
    for (const m of await tx.select().from(manufacturers)) mfrIdBySlug.set(m.slug, m.id);
    const mfrId = (name: string) => aliasMap.get(slugify(name)) ?? mfrIdBySlug.get(slugify(name))!;

    // 2. Produtos: posição mais frequente de cada código
    const posCount = new Map<string, { code: string; counts: Map<Position, number> }>();
    for (const v of parsed.vehicles) {
      for (const f of v.filters) {
        const norm = normalizeCode(f.code);
        const e = posCount.get(norm) ?? { code: f.code, counts: new Map() };
        e.counts.set(f.position, (e.counts.get(f.position) ?? 0) + 1);
        posCount.set(norm, e);
      }
    }
    const productValues = [...posCount.entries()].map(([norm, e]) => ({
      code: e.code,
      codeNorm: norm,
      slug: productSlug(e.code),
      position: [...e.counts.entries()].sort((a, b) => b[1] - a[1])[0][0],
      importId: imp.id,
    }));
    for (const part of chunks(productValues)) {
      await tx
        .insert(products)
        .values(part)
        .onConflictDoUpdate({
          target: products.codeNorm,
          set: {
            position: sql`coalesce(${products.position}, excluded.position)`,
            updatedAt: sql`now()`,
          },
        });
    }
    const productId = new Map<string, number>();
    for (const part of chunks([...posCount.keys()])) {
      const rows = await tx
        .select({ id: products.id, codeNorm: products.codeNorm })
        .from(products)
        .where(inArray(products.codeNorm, part));
      rows.forEach((r) => productId.set(r.codeNorm, r.id));
    }

    // Códigos antigos (FAC → CAB) continuam encontráveis pela busca
    const oldCodes = new Map<string, string>();
    for (const v of parsed.vehicles) for (const f of v.filters) if (f.oldCode) oldCodes.set(normalizeCode(f.code), f.oldCode);
    const oldRefs = [...oldCodes].map(([norm, old]) => ({
      productId: productId.get(norm)!,
      brand: OLD_CODE_BRAND,
      code: old,
      codeNorm: normalizeCode(old),
      isOriginal: false,
      importId: imp.id,
    }));
    for (const part of chunks(oldRefs)) await tx.insert(crossReferences).values(part).onConflictDoNothing();
    // Produtos gravados antes com o código antigo deixam de existir.
    const oldNorms = [...oldCodes.values()].map(normalizeCode);
    for (const part of chunks(oldNorms)) await tx.delete(products).where(inArray(products.codeNorm, part));

    // 3. Substitui veículos e aplicações (todas, ou só as dos filtros da planilha)
    if (mode === "replace") {
      await tx.delete(applications);
      await tx.delete(vehicles);
    } else if (mode === "merge") {
      for (const part of chunks([...productId.values()])) {
        await tx.delete(applications).where(inArray(applications.productId, part));
      }
      await tx.execute(sql`delete from ${vehicles} v where not exists (select 1 from ${applications} a where a.vehicle_id = v.id)`);
    }

    if (mode === "update" || mode === "add") {
      const r = await applyByVehicle(tx, parsed, { productId, mfrId, importId: imp.id, overwrite: mode === "update" });
      return { importId: imp.id, products: productValues.length, vehicles: r.newVehicles, applications: r.applications, manufacturers: names.length };
    }

    // Veículos: reaproveita o que já existe igual (nunca duplica)
    const vehicleId = new Map<string, number>();
    for (const v of await tx.select().from(vehicles)) vehicleId.set(vehicleKey(v), v.id);
    const rows = parsed.vehicles.map((v) => {
      const value = {
        segment: v.segment,
        manufacturerId: mfrId(v.manufacturer),
        model: v.model,
        modelSlug: slugify(v.model),
        engine: v.engine,
        version: v.version,
        fuel: v.fuel,
        yearFrom: v.yearFrom,
        monthFrom: v.monthFrom,
        yearTo: v.yearTo,
        monthTo: v.monthTo,
        cabinFilterLocation: v.cabinFilterLocation,
        importId: imp.id,
        sourceRow: v.row,
      };
      return { v, value, key: vehicleKey(value) };
    });
    const toInsert = new Map<string, (typeof rows)[number]["value"]>();
    for (const r of rows) if (!vehicleId.has(r.key) && !toInsert.has(r.key)) toInsert.set(r.key, r.value);
    let newVehicles = 0;
    for (const part of chunks([...toInsert])) {
      const inserted = await tx
        .insert(vehicles)
        .values(part.map(([, value]) => value))
        .returning({ id: vehicles.id });
      part.forEach(([key], i) => vehicleId.set(key, inserted[i].id));
      newVehicles += inserted.length;
    }

    let applicationCount = 0;
    const appValues = rows.flatMap((r) =>
      r.v.filters.map((f) => ({
        vehicleId: vehicleId.get(r.key)!,
        productId: productId.get(normalizeCode(f.code))!,
        position: f.position,
      })),
    );
    for (const ap of chunks(appValues)) {
      if (!ap.length) continue;
      const r = await tx.insert(applications).values(ap).onConflictDoNothing().returning({ id: applications.id });
      applicationCount += r.length;
    }

    return {
      importId: imp.id,
      products: productValues.length,
      vehicles: newVehicles,
      applications: applicationCount,
      manufacturers: names.length,
    };
  });
}

function vehicleValue(v: LegacyResult["vehicles"][number], manufacturerId: number, importId: number) {
  return {
    segment: v.segment,
    manufacturerId,
    model: v.model,
    modelSlug: slugify(v.model),
    engine: v.engine,
    version: v.version,
    fuel: v.fuel,
    yearFrom: v.yearFrom,
    monthFrom: v.monthFrom,
    yearTo: v.yearTo,
    monthTo: v.monthTo,
    cabinFilterLocation: v.cabinFilterLocation,
    importId,
    sourceRow: v.row,
  };
}

async function loadVehicleIndex(q: Tx | typeof db) {
  const list = await q.select().from(vehicles);
  return buildVehicleIndex(list.map((v) => ({ ...v, exactKey: vehicleKey(v) })));
}

async function loadApps(q: Tx | typeof db) {
  const byVehicle = new Map<number, (ExistingApp & { id: number })[]>();
  for (const a of await q
    .select({ id: applications.id, vehicleId: applications.vehicleId, productId: applications.productId, position: applications.position })
    .from(applications))
    byVehicle.set(a.vehicleId, [...(byVehicle.get(a.vehicleId) ?? []), a]);
  return byVehicle;
}

const hasFilters = (v: LegacyResult["vehicles"][number]) => v.filters.length > 0;

/** Grava a planilha casando cada linha com o veículo que já existe (modos update e add). */
async function applyByVehicle(
  tx: Tx,
  parsed: LegacyResult,
  ctx: { productId: Map<string, number>; mfrId: (name: string) => number; importId: number; overwrite: boolean },
) {
  const index = await loadVehicleIndex(tx);
  const apps = await loadApps(tx);
  const segmentOf = new Map((await tx.select({ id: vehicles.id, segment: vehicles.segment }).from(vehicles)).map((v) => [v.id, v.segment]));

  // Linhas sem par no site viram veículos novos (linhas iguais entre si viram um só)
  const newByKey = new Map<string, ReturnType<typeof vehicleValue>>();
  const targetsOf = parsed.vehicles.map((v) => {
    const value = vehicleValue(v, ctx.mfrId(v.manufacturer), ctx.importId);
    const key = vehicleKey(value);
    const ids = index.match({ ...value, exactKey: key });
    // Linha sem nenhum filtro não vira veículo no site
    if (!ids.length && hasFilters(v) && !newByKey.has(key)) newByKey.set(key, value);
    return { v, ids, key };
  });
  const newId = new Map<string, number>();
  for (const part of chunks([...newByKey])) {
    const inserted = await tx.insert(vehicles).values(part.map(([, value]) => value)).returning({ id: vehicles.id });
    part.forEach(([key], i) => newId.set(key, inserted[i].id));
  }

  // Filtros da planilha por veículo do site (várias linhas podem cair no mesmo)
  const wanted = new Map<number, Map<number, Position>>();
  const onibus = new Set<number>();
  for (const t of targetsOf) {
    if (!t.v.filters.length) continue;
    const ids = t.ids.length ? t.ids : [newId.get(t.key)!];
    for (const id of ids) {
      const m = wanted.get(id) ?? new Map<number, Position>();
      for (const f of t.v.filters) m.set(ctx.productId.get(normalizeCode(f.code))!, f.position);
      wanted.set(id, m);
      // A base geral junta "Caminhões e Ônibus": a planilha de ônibus corrige a linha
      if (t.v.segment === "onibus" && segmentOf.get(id) === "caminhao") onibus.add(id);
    }
  }

  const deleteIds: number[] = [];
  const values: { vehicleId: number; productId: number; position: Position }[] = [];
  for (const [vehicleId, filters] of wanted) {
    const existing = apps.get(vehicleId) ?? [];
    const positions = new Set(filters.values());
    // Sobrescrever: sai o que a planilha troca (os tipos que ela preenche e os mesmos códigos em outro tipo)
    const replaced = ctx.overwrite ? existing.filter((a) => positions.has(a.position) || filters.has(a.productId)) : [];
    deleteIds.push(...replaced.map((a) => a.id));
    const kept = new Set(existing.filter((a) => !replaced.includes(a)).map((a) => a.productId));
    for (const [productId, position] of filters) if (!kept.has(productId)) values.push({ vehicleId, productId, position });
  }
  for (const part of chunks(deleteIds)) await tx.delete(applications).where(inArray(applications.id, part));
  let applicationCount = 0;
  for (const part of chunks(values)) {
    const r = await tx.insert(applications).values(part).onConflictDoNothing().returning({ id: applications.id });
    applicationCount += r.length;
  }
  if (ctx.overwrite) for (const part of chunks([...onibus])) await tx.update(vehicles).set({ segment: "onibus" }).where(inArray(vehicles.id, part));
  return { newVehicles: newId.size, applications: applicationCount };
}

/**
 * Confronta a planilha com o site sem gravar nada: quantas linhas casam com um
 * veículo que já existe, quantas trazem filtros novos ou diferentes, e quantas
 * são veículos novos.
 */
export async function compareLegacy(parsed: LegacyResult) {
  const index = await loadVehicleIndex(db);
  const apps = await loadApps(db);
  const mfr = new Map<string, number>();
  for (const m of await db.select().from(manufacturers)) mfr.set(m.slug, m.id);
  for (const a of await db.select().from(manufacturerAliases)) mfr.set(slugify(a.alias), a.manufacturerId);
  const prod = new Map<string, number>();
  for (const p of await db.select({ id: products.id, codeNorm: products.codeNorm }).from(products)) prod.set(p.codeNorm, p.id);

  const out = { rows: parsed.vehicles.length, matched: 0, same: 0, adds: 0, conflicts: 0, fewer: 0, newVehicles: 0, newCodes: new Set<string>() };
  for (const v of parsed.vehicles) {
    for (const f of v.filters) if (!prod.has(normalizeCode(f.code))) out.newCodes.add(f.code);
    const mId = mfr.get(slugify(v.manufacturer)) ?? null;
    const value = mId == null ? null : vehicleValue(v, mId, 0);
    const ids = value ? index.match({ ...value, exactKey: vehicleKey(value) }) : [];
    if (!ids.length) {
      out.newVehicles++;
      continue;
    }
    out.matched++;
    const sheet = v.filters.flatMap((f) => (prod.has(normalizeCode(f.code)) ? [{ productId: prod.get(normalizeCode(f.code))!, position: f.position }] : []));
    const d = diffFilters(sheet, ids.flatMap((id) => apps.get(id) ?? []));
    const extra = v.filters.length - sheet.length; // códigos que nem existem ainda
    if (d.conflicts) out.conflicts++;
    else if (d.added + extra) out.adds++;
    else if (d.missing) out.fewer++;
    else out.same++;
  }
  return { ...out, newCodes: [...out.newCodes].sort() };
}

/**
 * Grava a base de equivalências: cria ou atualiza os produtos e substitui as
 * equivalências (concorrentes e originais) de cada produto que está no arquivo.
 * Produtos e equivalências que não estão no arquivo ficam como estão.
 */
export async function applyEquivalenceImport(parsed: EquivResult, opts: ApplyOptions & { overwrite?: boolean }) {
  const overwrite = opts.overwrite ?? true;
  return db.transaction(async (tx) => {
    const [imp] = await tx
      .insert(imports)
      .values({
        fileName: opts.fileName,
        kind: "equivalencias",
        mode: overwrite ? "upsert" : "add",
        userId: opts.userId ?? null,
        stats: parsed.stats,
        warnings: parsed.issues,
      })
      .returning({ id: imports.id });

    for (const part of chunks(parsed.products, 500)) {
      await tx
        .insert(products)
        .values(
          part.map((p) => ({
            code: p.code,
            codeNorm: normalizeCode(p.code),
            slug: productSlug(p.code),
            position: p.position,
            name: p.typeLabel,
            line: p.line,
            applicationSummary: p.applicationSummary,
            importId: imp.id,
          })),
        )
        .onConflictDoUpdate({
          target: products.codeNorm,
          // Sem sobrescrever, só preenche o que estiver vazio
          set: overwrite
            ? {
                position: sql`coalesce(excluded.position, ${products.position})`,
                name: sql`coalesce(excluded.name, ${products.name})`,
                line: sql`coalesce(excluded.line, ${products.line})`,
                applicationSummary: sql`coalesce(excluded.application_summary, ${products.applicationSummary})`,
                updatedAt: sql`now()`,
              }
            : {
                position: sql`coalesce(${products.position}, excluded.position)`,
                name: sql`coalesce(${products.name}, excluded.name)`,
                line: sql`coalesce(${products.line}, excluded.line)`,
                applicationSummary: sql`coalesce(${products.applicationSummary}, excluded.application_summary)`,
              },
        });
    }

    const idByNorm = new Map<string, number>();
    for (const part of chunks(parsed.products.map((p) => normalizeCode(p.code)))) {
      const rows = await tx
        .select({ id: products.id, codeNorm: products.codeNorm })
        .from(products)
        .where(inArray(products.codeNorm, part));
      rows.forEach((r) => idByNorm.set(r.codeNorm, r.id));
    }
    const ids = [...idByNorm.values()];
    if (overwrite) {
      for (const part of chunks(ids)) {
        await tx
          .delete(crossReferences)
          .where(and(inArray(crossReferences.productId, part), ne(crossReferences.brand, OLD_CODE_BRAND)));
      }
    }

    const refValues = parsed.products.flatMap((p) =>
      p.refs.map((r) => ({
        productId: idByNorm.get(normalizeCode(p.code))!,
        brand: r.brand,
        code: r.code,
        codeNorm: normalizeCode(r.code),
        isOriginal: r.isOriginal,
        importId: imp.id,
      })),
    );
    let refCount = 0;
    for (const part of chunks(refValues)) {
      const r = await tx.insert(crossReferences).values(part).onConflictDoNothing().returning({ id: crossReferences.id });
      refCount += r.length;
    }

    // "Múltiplo" (unidades por caixa) da ABC não aparece no site (pedido do Leandro, 16/12/2026).

    // Kits: substitui a composição de cada kit da planilha; sem sobrescrever,
    // só monta os kits que ainda não têm filtros
    let kits = parsed.products.filter((p) => p.kitComponents);
    if (!overwrite) {
      const withItems = new Set((await tx.selectDistinct({ id: kitItems.kitId }).from(kitItems)).map((r) => r.id));
      kits = kits.filter((k) => !withItems.has(idByNorm.get(normalizeCode(k.code))!));
    }
    const kitIds = kits.map((k) => idByNorm.get(normalizeCode(k.code))!);
    for (const part of chunks(kitIds)) await tx.delete(kitItems).where(inArray(kitItems.kitId, part));
    const kitValues = kits.flatMap((k) =>
      k.kitComponents!.map((c, i) => ({
        kitId: idByNorm.get(normalizeCode(k.code))!,
        componentId: idByNorm.get(normalizeCode(c.code))!,
        role: c.role,
        sort: i + 1,
      })),
    );
    for (const part of chunks(kitValues)) await tx.insert(kitItems).values(part).onConflictDoNothing();

    const skipped = parsed.skippedCodes.map(normalizeCode);
    for (const part of chunks(skipped)) await tx.delete(products).where(inArray(products.codeNorm, part));

    await deleteExampleProducts(tx);
    return { importId: imp.id, products: ids.length, refs: refCount, kits: kits.length };
  });
}

/**
 * Grava as abas PRODUTOS e ESPECIFICAÇÕES. Código que ainda não existe vira
 * produto novo. Só os campos preenchidos mudam; "-" apaga o valor.
 */
export async function applyProductSheets(parsed: ProductSheetResult, opts: ApplyOptions & { overwrite?: boolean }) {
  const overwrite = opts.overwrite ?? true;
  return db.transaction(async (tx) => {
    const [imp] = await tx
      .insert(imports)
      .values({
        fileName: opts.fileName,
        kind: "produtos",
        mode: overwrite ? "upsert" : "add",
        userId: opts.userId ?? null,
        stats: parsed.stats,
        warnings: parsed.issues,
      })
      .returning({ id: imports.id });

    const codes = new Map<string, string>();
    for (const p of parsed.products) codes.set(normalizeCode(p.code), p.code);
    for (const s of parsed.specs) if (!codes.has(normalizeCode(s.code))) codes.set(normalizeCode(s.code), s.code);
    for (const r of parsed.refs) if (!codes.has(normalizeCode(r.code))) codes.set(normalizeCode(r.code), r.code);
    for (const p of parsed.products) if (p.replacedBy && !codes.has(normalizeCode(p.replacedBy))) codes.set(normalizeCode(p.replacedBy), p.replacedBy);
    for (const part of chunks([...codes])) {
      await tx
        .insert(products)
        .values(part.map(([norm, code]) => ({ code, codeNorm: norm, slug: productSlug(code), importId: imp.id })))
        .onConflictDoNothing();
    }
    const idByNorm = new Map<string, number>();
    for (const part of chunks([...codes.keys()])) {
      for (const r of await tx.select({ id: products.id, codeNorm: products.codeNorm }).from(products).where(inArray(products.codeNorm, part)))
        idByNorm.set(r.codeNorm, r.id);
    }

    const created = new Set<number>();
    for (const part of chunks([...idByNorm.values()])) {
      for (const r of await tx.select({ id: products.id }).from(products).where(and(inArray(products.id, part), eq(products.importId, imp.id))))
        created.add(r.id);
    }
    for (const p of parsed.products) {
      const id = idByNorm.get(normalizeCode(p.code))!;
      const set: Partial<typeof products.$inferInsert> = { updatedAt: new Date() };
      const replacedById = p.replacedBy ? (idByNorm.get(normalizeCode(p.replacedBy)) ?? null) : undefined;
      if (overwrite || created.has(id)) {
        if (p.position) set.position = p.position;
        if (p.description) set.description = p.description === "-" ? null : p.description;
        if (p.status) set.status = p.status;
        if (replacedById !== undefined) set.replacedById = replacedById;
        if (p.line) set.line = p.line === "-" ? null : p.line;
        if (p.summary) set.applicationSummary = p.summary === "-" ? null : p.summary;
      } else {
        // Sem sobrescrever: só preenche o que está vazio; a situação fica como está
        if (p.position) set.position = sql`coalesce(${products.position}, ${p.position}::position)` as never;
        if (p.description && p.description !== "-") set.description = sql`coalesce(${products.description}, ${p.description})` as never;
        if (replacedById) set.replacedById = sql`coalesce(${products.replacedById}, ${replacedById})` as never;
        if (p.line && p.line !== "-") set.line = sql`coalesce(${products.line}, ${p.line})` as never;
        if (p.summary && p.summary !== "-") set.applicationSummary = sql`coalesce(${products.applicationSummary}, ${p.summary})` as never;
      }
      await tx.update(products).set(set).where(eq(products.id, id));
    }

    let specCount = 0;
    for (const s of parsed.specs) {
      const productId = idByNorm.get(normalizeCode(s.code))!;
      if (s.value === null) {
        if (!overwrite) continue;
        await tx.delete(productSpecs).where(and(eq(productSpecs.productId, productId), eq(productSpecs.key, s.key)));
        continue;
      }
      const insert = tx
        .insert(productSpecs)
        .values({ productId, key: s.key, label: s.label, value: s.value, unit: s.unit, sort: s.sort });
      const r = overwrite
        ? await insert
            .onConflictDoUpdate({
              target: [productSpecs.productId, productSpecs.key],
              set: { label: s.label, value: s.value, unit: s.unit, sort: s.sort },
            })
            .returning({ id: productSpecs.id })
        : await insert.onConflictDoNothing().returning({ id: productSpecs.id });
      specCount += r.length;
    }
    // Equivalências da aba EQUIVALÊNCIAS: somam às que já existem
    let refCount = 0;
    for (const part of chunks(parsed.refs)) {
      const r = await tx
        .insert(crossReferences)
        .values(
          part.map((x) => ({
            productId: idByNorm.get(normalizeCode(x.code))!,
            brand: x.brand,
            code: x.refCode,
            codeNorm: normalizeCode(x.refCode),
            isOriginal: x.isOriginal,
            importId: imp.id,
          })),
        )
        .onConflictDoNothing()
        .returning({ id: crossReferences.id });
      refCount += r.length;
    }
    await deleteExampleProducts(tx);
    return { importId: imp.id, products: parsed.products.length, specs: specCount, refs: refCount };
  });
}
