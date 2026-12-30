import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { SocialIcon } from "@/components/social-icon";
import { contactLines, socialLinks } from "@/lib/contact";

export const metadata: Metadata = { title: "Contato", description: "Fale com a Starfil Filtros Automotivos, em Mendes (RJ)." };

// Só mostra o que está preenchido em src/lib/contact.ts (sem formulário até haver para onde enviar)
export default function ContatoPage() {
  const lines = contactLines();
  return (
    <>
      <PageHeader title="Contato" trail={[{ label: "Contato" }]} />
      <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-10 sm:px-6">
        <p className="text-lg leading-relaxed">
          A <strong className="font-bold text-black">STARFIL</strong> fica em Mendes, no estado do Rio de Janeiro, a 100 km da capital.
        </p>
        <dl className="zebra flex flex-col divide-y divide-line overflow-hidden rounded-xl border border-line">
          {lines.map((c) => (
            <div key={c.label} className="flex flex-wrap justify-between gap-2 px-4 py-3">
              <dt className="text-muted">{c.label}</dt>
              <dd className="font-semibold">
                {c.href ? (
                  <a href={c.href} target={c.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer">
                    {c.value}
                  </a>
                ) : (
                  c.value
                )}
              </dd>
            </div>
          ))}
        </dl>
        {socialLinks().length > 0 && (
          <section className="flex flex-col gap-3">
            <h2 className="font-display text-xl font-extrabold">Redes sociais</h2>
            <ul className="flex flex-wrap gap-3">
              {socialLinks().map((r) => (
                <li key={r.net}>
                  <a
                    href={r.href}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 rounded-lg border-2 border-line px-4 py-2.5 font-semibold text-ink no-underline transition-colors hover:border-brand hover:text-brand"
                  >
                    <SocialIcon net={r.net} />
                    {r.label}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}
