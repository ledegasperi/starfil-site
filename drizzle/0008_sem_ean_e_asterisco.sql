-- Leandro (16/12/2026): EAN-13 não aparece no site e o "*" sai dos códigos.
DELETE FROM "product_specs" WHERE "key" = 'ean';--> statement-breakpoint
UPDATE "products" SET "code" = replace("code", '*', ''), "name" = replace("name", '*', '') WHERE "code" LIKE '%*%' OR "name" LIKE '%*%';--> statement-breakpoint
UPDATE "cross_references" SET "code" = replace("code", '*', '') WHERE "code" LIKE '%*%';
