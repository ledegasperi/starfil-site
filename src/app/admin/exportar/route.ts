import { currentUser } from "@/lib/auth";
import { buildCatalogExport } from "@/lib/export";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** Baixa o catálogo inteiro no formato da planilha-modelo. */
export async function GET() {
  if (!(await currentUser())) return new Response("Entre no admin primeiro.", { status: 401 });
  const { data } = await buildCatalogExport();
  const date = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="catalogo-starfil-${date}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
