import { sql } from "drizzle-orm";
import {
  boolean,
  customType,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  smallint,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/** Segmento do veículo: corresponde às abas da planilha atual. */
export const segmentEnum = pgEnum("segment", [
  "auto",
  "caminhao",
  "onibus",
  "trator",
  "colheitadeira",
  "industrial",
  "moto",
]);

/** Posição em que o filtro é montado no veículo (colunas da planilha). */
export const positionEnum = pgEnum("position", [
  "ar_cabine",
  "ar_primario",
  "ar_seguranca",
  "lubrificante",
  "combustivel",
  "direcao",
  "kit",
  "hidraulico",
  "separador_agua",
  "secador_freio",
  "separador_ar_oleo",
]);

export const productStatusEnum = pgEnum("product_status", [
  "ativo",
  "lancamento",
  "fora_de_linha",
  "em_desenvolvimento",
]);

export const userRoleEnum = pgEnum("user_role", ["admin", "editor"]);

export const imports = pgTable("imports", {
  id: serial("id").primaryKey(),
  fileName: text("file_name").notNull(),
  kind: text("kind").notNull(), // "legado" | "produtos" | "especificacoes" | "equivalencias" | "aplicacoes"
  mode: text("mode").notNull().default("upsert"), // "upsert" | "replace"
  userId: integer("user_id"),
  stats: jsonb("stats").$type<Record<string, number>>().notNull().default({}),
  warnings: jsonb("warnings").$type<ImportIssue[]>().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  undoneAt: timestamp("undone_at", { withTimezone: true }),
});

export type ImportIssue = {
  sheet: string;
  row: number;
  level: "erro" | "aviso";
  message: string;
};

export const products = pgTable(
  "products",
  {
    id: serial("id").primaryKey(),
    code: text("code").notNull(),
    codeNorm: text("code_norm").notNull(),
    slug: text("slug").notNull(),
    position: positionEnum("position"),
    name: text("name"),
    description: text("description"),
    /** Linha comercial: Leve, Pesada, Industrial e Marítima, Moto. */
    line: text("line"),
    /** Resumo das aplicações em texto livre, como vem na base de equivalências. */
    applicationSummary: text("application_summary"),
    status: productStatusEnum("status").notNull().default("ativo"),
    replacedById: integer("replaced_by_id"),
    importId: integer("import_id").references(() => imports.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("products_code_norm_uq").on(t.codeNorm),
    uniqueIndex("products_slug_uq").on(t.slug),
    index("products_code_norm_trgm").using("gin", sql`${t.codeNorm} gin_trgm_ops`),
  ],
);

/** Atributos técnicos flexíveis (altura, diâmetros, rosca...). */
export const productSpecs = pgTable(
  "product_specs",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    label: text("label").notNull(),
    value: text("value").notNull(),
    unit: text("unit"),
    sort: smallint("sort").notNull().default(0),
  },
  (t) => [uniqueIndex("product_specs_uq").on(t.productId, t.key)],
);

/** Equivalências: códigos de outras marcas e números originais de montadora. */
export const crossReferences = pgTable(
  "cross_references",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    brand: text("brand").notNull(),
    code: text("code").notNull(),
    codeNorm: text("code_norm").notNull(),
    isOriginal: boolean("is_original").notNull().default(false),
    importId: integer("import_id").references(() => imports.id, { onDelete: "set null" }),
  },
  (t) => [
    uniqueIndex("cross_refs_uq").on(t.productId, t.brand, t.codeNorm),
    index("cross_refs_code_norm_trgm").using("gin", sql`${t.codeNorm} gin_trgm_ops`),
  ],
);

export const manufacturers = pgTable(
  "manufacturers",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
  },
  (t) => [uniqueIndex("manufacturers_slug_uq").on(t.slug)],
);

/** Apelidos de montadora ("VW", "GM") que apontam para a forma oficial. */
export const manufacturerAliases = pgTable(
  "manufacturer_aliases",
  {
    id: serial("id").primaryKey(),
    alias: text("alias").notNull(),
    manufacturerId: integer("manufacturer_id")
      .notNull()
      .references(() => manufacturers.id, { onDelete: "cascade" }),
  },
  (t) => [uniqueIndex("manufacturer_aliases_uq").on(t.alias)],
);

/**
 * Um veículo como aparece numa linha da planilha: montadora, modelo, motor,
 * versão, combustível e faixa de anos. Ano final nulo = "até hoje".
 */
export const vehicles = pgTable(
  "vehicles",
  {
    id: serial("id").primaryKey(),
    segment: segmentEnum("segment").notNull(),
    manufacturerId: integer("manufacturer_id")
      .notNull()
      .references(() => manufacturers.id),
    model: text("model").notNull(),
    modelSlug: text("model_slug").notNull(),
    engine: text("engine"),
    version: text("version"),
    fuel: text("fuel"),
    yearFrom: smallint("year_from"),
    monthFrom: smallint("month_from"),
    yearTo: smallint("year_to"),
    monthTo: smallint("month_to"),
    cabinFilterLocation: text("cabin_filter_location"),
    importId: integer("import_id").references(() => imports.id, { onDelete: "set null" }),
    sourceRow: integer("source_row"),
  },
  (t) => [
    index("vehicles_lookup_idx").on(t.segment, t.manufacturerId, t.modelSlug),
    index("vehicles_model_trgm").using("gin", sql`${t.model} gin_trgm_ops`),
  ],
);

/** Aplicação: o elo entre um filtro e um veículo, na posição em que é montado. */
export const applications = pgTable(
  "applications",
  {
    id: serial("id").primaryKey(),
    vehicleId: integer("vehicle_id")
      .notNull()
      .references(() => vehicles.id, { onDelete: "cascade" }),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    position: positionEnum("position").notNull(),
  },
  (t) => [
    uniqueIndex("applications_uq").on(t.vehicleId, t.productId, t.position),
    index("applications_product_idx").on(t.productId),
  ],
);

/** Imagens lidas da pasta do FTP, ligadas ao produto pelo nome do arquivo. */
export const productImages = pgTable(
  "product_images",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id").references(() => products.id, { onDelete: "cascade" }),
    sourcePath: text("source_path").notNull(),
    kind: text("kind").notNull().default("foto"), // "foto" | "desenho"
    sort: smallint("sort").notNull().default(1),
    hash: text("hash").notNull(),
    width: integer("width"),
    height: integer("height"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("product_images_path_uq").on(t.sourcePath)],
);

export const users = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    email: text("email").notNull(),
    name: text("name").notNull(),
    passwordHash: text("password_hash").notNull(),
    role: userRoleEnum("role").notNull().default("editor"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("users_email_uq").on(t.email)],
);

/**
 * Link de visualização da homologação: quem abre /v/<token> vê o site até a
 * data de validade. Cancelar (revokedAt) derruba o acesso na hora.
 */
export const previewLinks = pgTable(
  "preview_links",
  {
    id: serial("id").primaryKey(),
    token: text("token").notNull(),
    label: text("label"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("preview_links_token_uq").on(t.token)],
);

const bytea = customType<{ data: Buffer }>({ dataType: () => "bytea" });

/** Planilha enviada no admin, guardada até o usuário confirmar ou cancelar a importação. */
export const pendingUploads = pgTable("pending_uploads", {
  token: text("token").primaryKey(),
  fileName: text("file_name").notNull(),
  data: bytea("data").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Variantes WebP das fotos quando o servidor não tem pasta própria
 * (homologação na Vercel). Na VPS elas ficam em IMAGES_OUTPUT_DIR.
 */
export const imageFiles = pgTable("image_files", {
  name: text("name").primaryKey(),
  data: bytea("data").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Composição de um kit (FPA184/KIT = FPA184 primário + FSR840 segurança).
 * O kit é vendido como item único; cada filtro mantém as próprias
 * especificações e equivalências, e as aplicações são as do kit.
 */
export const kitItems = pgTable(
  "kit_items",
  {
    kitId: integer("kit_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    componentId: integer("component_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    role: text("role").notNull(), // "primario" | "seguranca"
    sort: smallint("sort").notNull().default(1),
  },
  (t) => [uniqueIndex("kit_items_uq").on(t.kitId, t.componentId), index("kit_items_component_idx").on(t.componentId)],
);
