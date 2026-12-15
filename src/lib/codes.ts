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
