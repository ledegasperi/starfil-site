CREATE TABLE "pending_uploads" (
	"token" text PRIMARY KEY NOT NULL,
	"file_name" text NOT NULL,
	"data" "bytea" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
