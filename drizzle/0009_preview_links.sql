CREATE TABLE "preview_links" (
	"id" serial PRIMARY KEY NOT NULL,
	"token" text NOT NULL,
	"label" text,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "preview_links_token_uq" ON "preview_links" USING btree ("token");