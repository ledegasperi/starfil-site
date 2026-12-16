CREATE TABLE "kit_items" (
	"kit_id" integer NOT NULL,
	"component_id" integer NOT NULL,
	"role" text NOT NULL,
	"sort" smallint DEFAULT 1 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "kit_items" ADD CONSTRAINT "kit_items_kit_id_products_id_fk" FOREIGN KEY ("kit_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kit_items" ADD CONSTRAINT "kit_items_component_id_products_id_fk" FOREIGN KEY ("component_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "kit_items_uq" ON "kit_items" USING btree ("kit_id","component_id");--> statement-breakpoint
CREATE INDEX "kit_items_component_idx" ON "kit_items" USING btree ("component_id");