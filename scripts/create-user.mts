/**
 * Cria ou atualiza um usuário do admin.
 * Uso: npm run user -- email@dominio "Nome" senha [admin|editor]
 */
import "dotenv/config";
import { db } from "@/db";
import { users } from "@/db/schema";
import { hashPassword } from "@/lib/auth-hash";

const [email, name, password, role = "admin"] = process.argv.slice(2);
if (!email || !name || !password || password.length < 8 || !["admin", "editor"].includes(role)) {
  console.error('Uso: npm run user -- email "Nome" senha(8+ caracteres) [admin|editor]');
  process.exit(1);
}
const r = role as "admin" | "editor";
const passwordHash = await hashPassword(password);
await db
  .insert(users)
  .values({ email: email.toLowerCase(), name, passwordHash, role: r })
  .onConflictDoUpdate({ target: users.email, set: { name, passwordHash, role: r } });
console.log(`Usuário ${email} (${role}) pronto.`);
process.exit(0);
