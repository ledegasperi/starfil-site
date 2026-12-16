import { eq } from "drizzle-orm";
import { db } from "@/db";
import { previewLinks } from "@/db/schema";

export const PREVIEW_COOKIE = "sf_preview";

/** O site só fica aberto a todos quando SITE_PUBLIC=1 (no lançamento). */
export const sitePublic = () => process.env.SITE_PUBLIC === "1";

// Cancelamento vale em até 30 s: evita ir ao banco a cada página
const cache = new Map<number, { ok: boolean; at: number }>();

export async function previewLinkActive(id: number): Promise<boolean> {
  const hit = cache.get(id);
  if (hit && Date.now() - hit.at < 30_000) return hit.ok;
  const [l] = await db
    .select({ expiresAt: previewLinks.expiresAt, revokedAt: previewLinks.revokedAt })
    .from(previewLinks)
    .where(eq(previewLinks.id, id));
  const ok = !!l && !l.revokedAt && l.expiresAt.getTime() > Date.now();
  cache.set(id, { ok, at: Date.now() });
  return ok;
}
