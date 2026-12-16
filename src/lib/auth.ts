import "server-only";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { users } from "@/db/schema";
import { readSigned, signValue } from "@/lib/signed";

export { hashPassword, verifyPassword } from "@/lib/auth-hash";

export const SESSION_COOKIE = "sf_session";
const COOKIE = SESSION_COOKIE;
const MAX_AGE = 60 * 60 * 12; // 12 horas

export async function startSession(userId: number) {
  (await cookies()).set(COOKIE, signValue({ u: userId, e: Math.floor(Date.now() / 1000) + MAX_AGE }), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

export async function currentUser() {
  const data = readSigned<{ u: number; e: number }>((await cookies()).get(COOKIE)?.value);
  if (!data) return null;
  const [user] = await db
    .select({ id: users.id, name: users.name, email: users.email, role: users.role })
    .from(users)
    .where(eq(users.id, data.u))
    .limit(1);
  return user ?? null;
}

/** Use em toda página e ação do admin: sem login, vai para a tela de entrada. */
export async function requireUser(role?: "admin") {
  const user = await currentUser();
  if (!user) redirect("/admin/entrar");
  if (role === "admin" && user.role !== "admin") redirect("/admin");
  return user;
}
