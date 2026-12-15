import { normalizeCode } from "@/lib/codes";

/** Só o sublinhado separa o sufixo: "FC47-1.jpg" é o código FC47/1, e não a foto 1 do FC47. */
export const EXT = /\.(jpe?g|png|webp|tiff?)$/i;

export type ParsedImageName = { codeNorm: string; kind: "foto" | "desenho"; sort: number };

export function parseImageName(fileName: string): ParsedImageName | null {
  if (!EXT.test(fileName)) return null;
  const base = fileName.replace(EXT, "").trim();
  const m = base.match(/^(.*?)(?:_(desenho|\d{1,2}))?$/i);
  if (!m) return null;
  const codeNorm = normalizeCode(m[1]);
  if (codeNorm.length < 2) return null;
  const suffix = m[2]?.toLowerCase();
  if (suffix === "desenho") return { codeNorm, kind: "desenho", sort: 1 };
  return { codeNorm, kind: "foto", sort: suffix ? Number(suffix) : 1 };
}
