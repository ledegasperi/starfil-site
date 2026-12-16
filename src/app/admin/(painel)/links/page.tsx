import { desc } from "drizzle-orm";
import { headers } from "next/headers";
import { db } from "@/db";
import { previewLinks } from "@/db/schema";
import { sitePublic } from "@/lib/preview";
import { cancelarLink, gerarLink, reativarLink } from "./actions";
import { CopyLink } from "./copy-link";
import { DeleteLink } from "./delete-link";

const fmt = (d: Date) => d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });
const input = "h-11 rounded-lg border border-line bg-white px-3 text-[15px]";

/** Hora de agora (página dinâmica, recalculada a cada visita). */
function currentTime() {
  return Date.now();
}

function remaining(d: Date) {
  const min = Math.round((d.getTime() - Date.now()) / 60_000);
  const dd = Math.floor(min / 1440);
  const hh = Math.floor((min % 1440) / 60);
  const mm = min % 60;
  return [dd && `${dd}d`, hh && `${hh}h`, `${mm}min`].filter(Boolean).join(" ");
}

export default async function LinksPage({ searchParams }: PageProps<"/admin/links">) {
  const sp = await searchParams;
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  const links = await db.select().from(previewLinks).orderBy(desc(previewLinks.createdAt)).limit(50);
  const now = currentTime();

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-2xl font-bold">Links de visualização</h1>
      <p className="text-muted">
        {sitePublic()
          ? "O site está aberto ao público (SITE_PUBLIC=1): os links não são necessários."
          : "O site está fechado: sem um link válido aparece a tela “em construção”. Quem está logado no admin vê tudo. Um link reativado volta a valer com o mesmo endereço."}
      </p>

      <form action={gerarLink} className="flex flex-wrap items-end gap-3 rounded-xl border border-line p-5">
        <label className="flex min-w-56 flex-1 flex-col gap-1 text-sm text-muted">
          Para quem (opcional)
          <input name="label" placeholder="Ex.: Starfil, reunião de 18/12" className={input} />
        </label>
        <label className="flex w-24 flex-col gap-1 text-sm text-muted">
          Dias
          <input name="dias" type="number" min={0} defaultValue={2} className={input} />
        </label>
        <label className="flex w-24 flex-col gap-1 text-sm text-muted">
          Horas
          <input name="horas" type="number" min={0} max={23} defaultValue={0} className={input} />
        </label>
        <label className="flex w-24 flex-col gap-1 text-sm text-muted">
          Minutos
          <input name="minutos" type="number" min={0} max={59} defaultValue={0} className={input} />
        </label>
        <button type="submit" className="h-11 rounded-lg bg-brand px-5 font-semibold text-white hover:bg-brand-dark">
          Gerar link
        </button>
      </form>
      {sp.erro === "validade" && <p className="text-brand-dark">Escolha uma validade de pelo menos 1 minuto.</p>}

      {links.length > 0 && (
        <ul className="zebra divide-y divide-line rounded-xl border border-line">
          {links.map((l) => {
            const active = !l.revokedAt && l.expiresAt.getTime() > now;
            return (
              <li key={l.id} className={`flex flex-wrap items-center gap-3 px-4 py-3 ${String(l.id) === sp.novo ? "ring-2 ring-brand ring-inset" : ""}`}>
                <span className="w-48 shrink-0">
                  <span className="block font-semibold">{l.label ?? "Sem nome"}</span>
                  <span className="text-sm text-muted">
                    {l.revokedAt
                      ? `Cancelado em ${fmt(l.revokedAt)}`
                      : active
                        ? `Vale até ${fmt(l.expiresAt)} (faltam ${remaining(l.expiresAt)})`
                        : `Expirou em ${fmt(l.expiresAt)}`}
                  </span>
                </span>
                {active ? (
                  <>
                    <CopyLink url={`${origin}/v/${l.token}`} />
                    <form action={cancelarLink}>
                      <input type="hidden" name="id" value={l.id} />
                      <button type="submit" className="h-9 rounded-md border border-line px-3 text-sm hover:border-brand hover:text-brand">
                        Cancelar
                      </button>
                    </form>
                  </>
                ) : (
                  <form action={reativarLink} className="flex flex-wrap items-center gap-2 text-sm text-muted">
                    <input type="hidden" name="id" value={l.id} />
                    <span>Reativar por</span>
                    <input name="dias" type="number" min={0} defaultValue={2} aria-label="Dias" className="h-9 w-16 rounded-md border border-line bg-white px-2" />d
                    <input name="horas" type="number" min={0} max={23} defaultValue={0} aria-label="Horas" className="h-9 w-16 rounded-md border border-line bg-white px-2" />h
                    <input name="minutos" type="number" min={0} max={59} defaultValue={0} aria-label="Minutos" className="h-9 w-16 rounded-md border border-line bg-white px-2" />min
                    <button type="submit" className="h-9 rounded-md border border-line px-3 font-semibold text-ink hover:border-brand hover:text-brand">
                      Reativar
                    </button>
                  </form>
                )}
                <span className="ml-auto">
                  <DeleteLink id={l.id} />
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
