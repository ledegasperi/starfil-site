import { sql } from "drizzle-orm";
import { db } from "@/db";
import { currentUser } from "@/lib/auth";
import { draftApplications, type DraftInput } from "@/lib/import/application-draft";
import { buildDraftWorkbook } from "@/lib/import/application-draft-xlsx";

export const dynamic = "force-dynamic";

/** Baixa a planilha-rascunho com os filtros que ainda não têm aplicação cadastrada. */
export async function GET() {
  if (!(await currentUser())) return new Response("Entre no admin primeiro.", { status: 401 });
  const items = await db.execute<DraftInput>(sql`
    select p.code, p.line, p.position, p.application_summary as summary
    from products p
    where not exists (select 1 from applications a where a.product_id = p.id)
    order by p.line, p.code
  `);
  const rows = draftApplications([...items]);
  const data = await buildDraftWorkbook(rows, items.length);
  const date = new Date().toISOString().slice(0, 10);
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="aplicacoes-a-revisar-${date}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
