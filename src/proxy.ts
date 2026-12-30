import { NextResponse, type NextRequest } from "next/server";
import { PREVIEW_COOKIE, previewLinkActive, sitePublic } from "@/lib/preview";
import { readSigned } from "@/lib/signed";

/**
 * Homologação fechada: só entra quem está logado no admin ou abriu um link
 * de visualização válido. Os demais veem a tela "em construção".
 * O admin, o login e o próprio link ficam sempre acessíveis.
 */
export async function proxy(req: NextRequest) {
  if (sitePublic()) return NextResponse.next();
  const { pathname } = req.nextUrl;
  if (pathname.startsWith("/admin") || pathname.startsWith("/v/") || pathname === "/em-construcao") return NextResponse.next();

  if (readSigned<{ u: number; e: number }>(req.cookies.get("sf_session")?.value)) return NextResponse.next();
  const preview = readSigned<{ l: number; e: number }>(req.cookies.get(PREVIEW_COOKIE)?.value);
  if (preview && (await previewLinkActive(preview.l))) return NextResponse.next();

  if (req.method !== "GET" && req.method !== "HEAD") return new NextResponse(null, { status: 403 });
  const res = NextResponse.rewrite(new URL("/em-construcao", req.url));
  if (preview) res.cookies.delete(PREVIEW_COOKIE);
  return res;
}

export const config = {
  // Arquivos do Next, imagens e ícones passam direto
  matcher: ["/((?!_next/|img/|icones/|banners/|fichas/|favicon.ico|robots.txt).*)"],
};
