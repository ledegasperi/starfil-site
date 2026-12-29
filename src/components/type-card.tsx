import Image from "next/image";
import Link from "next/link";
import { POSITION_SLUGS, POSITIONS, type Position } from "@/lib/labels";

/** Ilustração de cada tipo (public/icones). Tipos sem desenho próprio reaproveitam o mais parecido. */
export const ICONS: Record<Position, string | null> = {
  ar_primario: "ar_primario",
  ar_seguranca: "ar_seguranca",
  ar_cabine: "ar_cabine",
  lubrificante: "lubrificante",
  combustivel: "combustivel",
  direcao: "hidraulico",
  hidraulico: "hidraulico",
  separador_agua: "combustivel",
  secador_freio: null,
  separador_ar_oleo: null,
  kit: "kit",
};

export function TypeCard({ position, count }: { position: Position; count: number }) {
  const icon = ICONS[position];
  return (
    <Link
      href={`/catalogo/${POSITION_SLUGS[position]}`}
      className="group flex items-center gap-4 rounded-xl border border-line p-4 font-semibold no-underline transition-colors hover:border-brand"
    >
      <span className="flex size-20 shrink-0 items-center justify-center">
        {icon ? (
          <Image
            src={`/icones/${icon}.webp`}
            alt=""
            width={80}
            height={80}
            className="size-20 object-contain transition-transform group-hover:scale-105"
          />
        ) : (
          <span className="size-14 rounded-full bg-[#f1efea]" />
        )}
      </span>
      <span>
        {POSITIONS[position]} <span className="font-normal text-muted">({count})</span>
      </span>
    </Link>
  );
}
