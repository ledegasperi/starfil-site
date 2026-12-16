import { and, eq, gt, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { previewLinks } from "@/db/schema";
import { PREVIEW_COOKIE } from "@/lib/preview";
import { signValue } from "@/lib/signed";

/** Abre o link de visualização: guarda um cookie que vale até a validade do link. */
export async function GET(req: Request, ctx: RouteContext<"/v/[token]">) {
  const { token } = await ctx.params;
  const [link] = await db
    .select()
    .from(previewLinks)
    .where(and(eq(previewLinks.token, token), isNull(previewLinks.revokedAt), gt(previewLinks.expiresAt, new Date())));
  if (!link) return NextResponse.redirect(new URL("/em-construcao?expirado=1", req.url));
  const e = Math.floor(link.expiresAt.getTime() / 1000);
  const res = NextResponse.redirect(new URL("/", req.url));
  res.cookies.set(PREVIEW_COOKIE, signValue({ l: link.id, e }), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: Math.max(60, e - Math.floor(Date.now() / 1000)),
  });
  return res;
}
