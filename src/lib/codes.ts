/**
 * Normalização de códigos: maiúsculas, sem espaço, hífen, ponto, barra ou
 * qualquer outro sinal. "HU 816/2 x" e "hu816-2X" viram "HU8162X".
 */
export function normalizeCode(code: string): string {
  return code
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

/** Texto para URL: minúsculas, sem acento, separado por hífen. */
export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Slug do produto a partir do código: "FC47/1i" -> "fc47-1i". */
export function productSlug(code: string): string {
  return slugify(code);
}

/** Separa uma lista de códigos colada pelo usuário (vírgula, ponto e vírgula ou quebra de linha). */
export function splitCodes(input: string): string[] {
  return input
    .split(/[,;\n\r\t]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Prefixos antigos de código Starfil e o prefixo que vale no site.
 * A planilha de aplicações do site antigo usa FAC204 para o filtro de cabine
 * que a base ABC chama de CAB204 (mesmos veículos, conferido em 16/12/2026).
 * FAC também é o prefixo da Vox, mas o código Vox do CAB204 é FAC303: o número
 * do site antigo é o da Starfil. As equivalências Vox vêm da coluna VOX da ABC.
 * Para inverter (mostrar FAC), troque para { CAB: "FAC" }.
 */
export const STARFIL_PREFIX_ALIASES: Record<string, string> = { FAC: "CAB" };

/**
 * Casos que não seguem a troca de prefixo, conferidos pelos veículos.
 * FAC811/9 (C3, C4 Cactus, 208, 2008 na planilha antiga) = CAB811 na ABC, linha 326.
 */
export const STARFIL_CODE_ALIASES: Record<string, string> = { FAC8119: "CAB811", CAB8119: "CAB811" };

/** Converte um código Starfil para a forma usada no site; devolve também o código antigo, se mudou. */
export function canonicalStarfilCode(code: string): { code: string; oldCode: string | null } {
  // O "*" que a Starfil usa como marcação não faz parte do código (pedido do Leandro, 16/12/2026)
  const trimmed = code.replace(/\*/g, "").trim();
  const explicit = STARFIL_CODE_ALIASES[normalizeCode(trimmed)];
  if (explicit) return { code: explicit, oldCode: trimmed };
  const m = trimmed.match(/^([A-Za-z]+)(\d.*)$/);
  if (m) {
    const target = STARFIL_PREFIX_ALIASES[m[1].toUpperCase()];
    if (target) return { code: target + m[2], oldCode: trimmed };
  }
  return { code: trimmed, oldCode: null };
}

/** Marca usada nas equivalências para guardar o código antigo da própria Starfil. */
export const OLD_CODE_BRAND = "Código no site antigo";
