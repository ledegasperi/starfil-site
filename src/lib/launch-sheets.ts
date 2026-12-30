/**
 * Fichas de lançamento (artes em public/fichas/<CÓDIGO>.webp e <CÓDIGO>-800.webp).
 * TESTE (30/12/2026): a Starfil ainda não tem lançamentos; estas 4 fichas foram
 * feitas para testar o layout e devem sair antes de o site ir ao ar.
 */
export const LAUNCH_SHEETS: { code: string; slug: string; type: string }[] = [
  { code: "FBC414i", slug: "fbc414i", type: "Filtro de combustível" },
  { code: "CAB204", slug: "cab204", type: "Filtro de cabine" },
  { code: "AL1005", slug: "al1005", type: "Filtro de ar" },
  { code: "FLB1072i", slug: "flb1072i", type: "Filtro de óleo" },
];
