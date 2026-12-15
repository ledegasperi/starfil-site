/**
 * Prepara o banco: aplica as migrações e, se ADMIN_EMAIL e ADMIN_PASSWORD
 * estiverem definidos, cria esse usuário administrador (só se ainda não existir).
 * Roda sozinho no deploy da Vercel (script vercel-build) e pode ser rodado à mão:
 *   npm run db:setup
 */
import "dotenv/config";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { users } from "../src/db/schema";
import { hashPassword } from "../src/lib/auth-hash";

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) {
  console.log("setup-db: DATABASE_URL não definida, pulando migrações.");
  process.exit(0);
}
const sql = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
const db = drizzle(sql);
await migrate(db, { migrationsFolder: "./drizzle" });
console.log("setup-db: migrações aplicadas.");

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD;
if (email && password) {
  if (password.length < 8) {
    console.error("setup-db: ADMIN_PASSWORD precisa ter 8 caracteres ou mais.");
    process.exit(1);
  }
  const r = await db
    .insert(users)
    .values({ email, name: process.env.ADMIN_NAME || "Administrador", passwordHash: await hashPassword(password), role: "admin" })
    .onConflictDoNothing()
    .returning({ id: users.id });
  console.log(r.length ? `setup-db: administrador ${email} criado.` : `setup-db: administrador ${email} já existia.`);
}
await sql.end();
