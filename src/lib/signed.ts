import { createHmac, timingSafeEqual } from "node:crypto";

/** Valores assinados com AUTH_SECRET (cookies de sessão e de visualização). */
function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 16) throw new Error("AUTH_SECRET ausente ou curta demais");
  return s;
}

export function signValue(data: object): string {
  const payload = Buffer.from(JSON.stringify(data)).toString("base64url");
  return `${payload}.${createHmac("sha256", secret()).update(payload).digest("base64url")}`;
}

/** Devolve o conteúdo se a assinatura confere e o campo "e" (expira, em segundos) não passou. */
export function readSigned<T extends { e: number }>(raw: string | undefined): T | null {
  if (!raw) return null;
  const [payload, sig] = raw.split(".");
  if (!payload || !sig) return null;
  const expected = createHmac("sha256", secret()).update(payload).digest("base64url");
  if (sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString()) as T;
    return data.e > Date.now() / 1000 ? data : null;
  } catch {
    return null;
  }
}
