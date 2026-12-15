import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

type Db = ReturnType<typeof drizzle<typeof schema>>;

const globalForDb = globalThis as unknown as { sql?: ReturnType<typeof postgres>; db?: Db };

function connect(): Db {
  if (globalForDb.db) return globalForDb.db;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL não definida");
  // prepare: false para funcionar atrás de pooler (Neon, PgBouncer).
  const sql = postgres(url, { max: process.env.VERCEL ? 1 : 10, prepare: false });
  globalForDb.sql = sql;
  globalForDb.db = drizzle(sql, { schema });
  return globalForDb.db;
}

/**
 * A conexão só abre na primeira consulta, para o build não exigir banco.
 */
export const db = new Proxy({} as Db, {
  get(_t, prop) {
    const real = connect();
    const value = Reflect.get(real, prop, real);
    return typeof value === "function" ? value.bind(real) : value;
  },
});

export { schema };
