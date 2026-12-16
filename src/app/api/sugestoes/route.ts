import { suggest } from "@/lib/suggest";

export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").slice(0, 60);
  return Response.json(await suggest(q), { headers: { "Cache-Control": "public, max-age=60, s-maxage=300" } });
}
