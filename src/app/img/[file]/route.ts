import { readVariant } from "@/lib/images/store";

const NAME = /^[a-f0-9]{20}-(thumb|card|zoom)\.webp$/;

/** Serve as imagens otimizadas. O nome leva o hash do conteúdo, então o cache pode ser eterno. */
export async function GET(_req: Request, ctx: RouteContext<"/img/[file]">) {
  const { file } = await ctx.params;
  if (!NAME.test(file)) return new Response("Não encontrado", { status: 404 });
  const data = await readVariant(file);
  if (!data) return new Response("Não encontrado", { status: 404 });
  return new Response(new Uint8Array(data), {
    headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
