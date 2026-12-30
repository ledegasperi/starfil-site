/**
 * Dados de contato da Starfil, usados no rodapé e na página Contato.
 * Só aparece o que estiver preenchido. Não inventar: preencher quando a
 * Starfil enviar (pedido em 29/12/2026).
 */
export const CONTACT: {
  city: string;
  address: string | null;
  phone: string | null;
  whatsapp: string | null; // só dígitos com DDI, ex.: 5524999999999
  email: string | null;
  instagram: string | null; // URL
  facebook: string | null; // URL
  linkedin: string | null; // URL
  cnpj: string | null;
} = {
  city: "Mendes, RJ",
  address: null,
  phone: null,
  whatsapp: null,
  email: null,
  instagram: "https://www.instagram.com/starfilfiltros/",
  facebook: "https://www.facebook.com/people/Starfil-Filtros/100069938716665/",
  linkedin: null,
  cnpj: null,
};

export type ContactLine = { label: string; value: string; href?: string };

export function contactLines(): ContactLine[] {
  const c = CONTACT;
  const lines: ContactLine[] = [];
  lines.push({ label: "Endereço", value: c.address ?? c.city });
  if (c.phone) lines.push({ label: "Telefone", value: c.phone, href: `tel:${c.phone.replace(/\D/g, "")}` });
  if (c.whatsapp) lines.push({ label: "WhatsApp", value: c.whatsapp, href: `https://wa.me/${c.whatsapp.replace(/\D/g, "")}` });
  if (c.email) lines.push({ label: "E-mail", value: c.email, href: `mailto:${c.email}` });
  return lines;
}

export type SocialNet = "instagram" | "facebook" | "linkedin" | "whatsapp";

/** Redes sociais preenchidas (o WhatsApp entra aqui também quando houver número). */
export function socialLinks(): { net: SocialNet; label: string; href: string }[] {
  const c = CONTACT;
  const out: { net: SocialNet; label: string; href: string }[] = [];
  if (c.instagram) out.push({ net: "instagram", label: "Instagram", href: c.instagram });
  if (c.facebook) out.push({ net: "facebook", label: "Facebook", href: c.facebook });
  if (c.linkedin) out.push({ net: "linkedin", label: "LinkedIn", href: c.linkedin });
  if (c.whatsapp) out.push({ net: "whatsapp", label: "WhatsApp", href: `https://wa.me/${c.whatsapp.replace(/\D/g, "")}` });
  return out;
}
