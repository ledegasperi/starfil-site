"use client";
import { usePathname } from "next/navigation";
import { SocialIcon } from "@/components/social-icon";
import { socialLinks } from "@/lib/contact";

/** Ícones das redes no topo (computador). No celular eles ficam dentro do botão Menu. */
export function HeaderSocial() {
  const home = usePathname() === "/";
  const links = socialLinks();
  if (!links.length) return null;
  return (
    <ul className={`hidden items-center gap-1 md:ml-auto md:flex lg:order-last ${home ? "" : "lg:-ml-5"}`}>
      {links.map((r) => (
        <li key={r.net}>
          <a
            href={r.href}
            target="_blank"
            rel="noreferrer"
            aria-label={`Starfil no ${r.label}`}
            title={r.label}
            className="flex h-9 w-9 items-center justify-center rounded-full text-[#20294d] transition-colors hover:text-brand"
          >
            <SocialIcon net={r.net} />
          </a>
        </li>
      ))}
    </ul>
  );
}
