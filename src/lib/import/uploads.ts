import "server-only";
import { randomBytes } from "node:crypto";
import { eq, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { pendingUploads } from "@/db/schema";

const TOKEN_RE = /^[a-f0-9]{24}$/;

/**
 * Guarda a planilha enviada até o usuário confirmar a importação. Fica no
 * banco, e não em disco, porque na Vercel cada requisição pode cair numa
 * máquina diferente. Envios com mais de um dia são apagados.
 */
export async function savePendingUpload(name: string, data: ArrayBuffer) {
  const token = randomBytes(12).toString("hex");
  await db.delete(pendingUploads).where(lt(pendingUploads.createdAt, sql`now() - interval '1 day'`));
  await db.insert(pendingUploads).values({ token, fileName: name, data: Buffer.from(data) });
  return token;
}

export async function readPendingUpload(token: string) {
  if (!TOKEN_RE.test(token)) return null;
  const [row] = await db.select().from(pendingUploads).where(eq(pendingUploads.token, token)).limit(1);
  return row ? { data: row.data, name: row.fileName } : null;
}

export async function discardPendingUpload(token: string) {
  if (!TOKEN_RE.test(token)) return;
  await db.delete(pendingUploads).where(eq(pendingUploads.token, token));
}
