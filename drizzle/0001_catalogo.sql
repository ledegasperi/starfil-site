CREATE TYPE "public"."position" AS ENUM('ar_cabine', 'ar_primario', 'ar_seguranca', 'lubrificante', 'combustivel', 'direcao', 'kit');--> statement-breakpoint
CREATE TYPE "public"."product_status" AS ENUM('ativo', 'lancamento', 'fora_de_linha', 'em_desenvolvimento');--> statement-breakpoint
CREATE TYPE "public"."segment" AS ENUM('auto', 'caminhao', 'onibus', 'trator', 'colheitadeira');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('admin', 'editor');--> statement-breakpoint
CREATE TABLE "applications" (
	"id" serial PRIMARY KEY NOT NULL,
	"vehicle_id" integer NOT NULL,
	"product_id" integer NOT NULL,
	"position" "position" NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cross_references" (
	"id" serial PRIMARY KEY NOT NULL,
	"product_id" integer NOT NULL,
	"brand" text NOT NULL,
	"code" text NOT NULL,
	"code_norm" text NOT NULL,
	"is_original" boolean DEFAULT false NOT NULL,
	"import_id" integer
);
--> statement-breakpoint
CREATE TABLE "imports" (
	"id" serial PRIMARY KEY NOT NULL,
	"file_name" text NOT NULL,
	"kind" text NOT NULL,
	"mode" text DEFAULT 'upsert' NOT NULL,
	"user_id" integer,
	"stats" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"warnings" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"undone_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "manufacturer_aliases" (
	"id" serial PRIMARY KEY NOT NULL,
	"alias" text NOT NULL,
	"manufacturer_id" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "manufacturers" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_images" (
	"id" serial PRIMARY KEY NOT NULL,
	"product_id" integer,
	"source_path" text NOT NULL,
	"kind" text DEFAULT 'foto' NOT NULL,
	"sort" smallint DEFAULT 1 NOT NULL,
	"hash" text NOT NULL,
	"width" integer,
	"height" integer,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_specs" (
	"id" serial PRIMARY KEY NOT NULL,
	"product_id" integer NOT NULL,
	"key" text NOT NULL,
	"label" text NOT NULL,
	"value" text NOT NULL,
	"unit" text,
	"sort" smallint DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "products" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"code_norm" text NOT NULL,
	"slug" text NOT NULL,
	"position" "position",
	"name" text,
	"description" text,
	"status" "product_status" DEFAULT 'ativo' NOT NULL,
	"replaced_by_id" integer,
	"import_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"name" text NOT NULL,
	"password_hash" text NOT NULL,
	"role" "user_role" DEFAULT 'editor' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vehicles" (
	"id" serial PRIMARY KEY NOT NULL,
	"segment" "segment" NOT NULL,
	"manufacturer_id" integer NOT NULL,
	"model" text NOT NULL,
	"model_slug" text NOT NULL,
	"engine" text,
	"version" text,
	"fuel" text,
	"year_from" smallint,
	"month_from" smallint,
	"year_to" smallint,
	"month_to" smallint,
	"cabin_filter_location" text,
	"import_id" integer,
	"source_row" integer
);
--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_vehicle_id_vehicles_id_fk" FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cross_references" ADD CONSTRAINT "cross_references_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cross_references" ADD CONSTRAINT "cross_references_import_id_imports_id_fk" FOREIGN KEY ("import_id") REFERENCES "public"."imports"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "manufacturer_aliases" ADD CONSTRAINT "manufacturer_aliases_manufacturer_id_manufacturers_id_fk" FOREIGN KEY ("manufacturer_id") REFERENCES "public"."manufacturers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_images" ADD CONSTRAINT "product_images_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_specs" ADD CONSTRAINT "product_specs_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_import_id_imports_id_fk" FOREIGN KEY ("import_id") REFERENCES "public"."imports"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_manufacturer_id_manufacturers_id_fk" FOREIGN KEY ("manufacturer_id") REFERENCES "public"."manufacturers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_import_id_imports_id_fk" FOREIGN KEY ("import_id") REFERENCES "public"."imports"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "applications_uq" ON "applications" USING btree ("vehicle_id","product_id","position");--> statement-breakpoint
CREATE INDEX "applications_product_idx" ON "applications" USING btree ("product_id");--> statement-breakpoint
CREATE UNIQUE INDEX "cross_refs_uq" ON "cross_references" USING btree ("product_id","brand","code_norm");--> statement-breakpoint
CREATE INDEX "cross_refs_code_norm_trgm" ON "cross_references" USING gin ("code_norm" gin_trgm_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "manufacturer_aliases_uq" ON "manufacturer_aliases" USING btree ("alias");--> statement-breakpoint
CREATE UNIQUE INDEX "manufacturers_slug_uq" ON "manufacturers" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "product_images_path_uq" ON "product_images" USING btree ("source_path");--> statement-breakpoint
CREATE UNIQUE INDEX "product_specs_uq" ON "product_specs" USING btree ("product_id","key");--> statement-breakpoint
CREATE UNIQUE INDEX "products_code_norm_uq" ON "products" USING btree ("code_norm");--> statement-breakpoint
CREATE UNIQUE INDEX "products_slug_uq" ON "products" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "products_code_norm_trgm" ON "products" USING gin ("code_norm" gin_trgm_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_uq" ON "users" USING btree ("email");--> statement-breakpoint
CREATE INDEX "vehicles_lookup_idx" ON "vehicles" USING btree ("segment","manufacturer_id","model_slug");--> statement-breakpoint
CREATE INDEX "vehicles_model_trgm" ON "vehicles" USING gin ("model" gin_trgm_ops);