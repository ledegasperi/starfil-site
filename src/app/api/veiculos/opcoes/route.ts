import { vehicleOptions } from "@/lib/catalog";
import { isSegment } from "@/lib/labels";

export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const segment = p.get("segmento");
  const year = Number(p.get("ano"));
  const opts = await vehicleOptions({
    segment: isSegment(segment) ? segment : undefined,
    manufacturer: p.get("montadora") || undefined,
    model: p.get("modelo") || undefined,
    year: Number.isInteger(year) && year > 1900 ? year : undefined,
  });
  return Response.json(opts, { headers: { "Cache-Control": "public, max-age=60, s-maxage=300" } });
}
