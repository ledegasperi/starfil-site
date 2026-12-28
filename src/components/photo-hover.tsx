"use client";
import { useState } from "react";
import { createPortal } from "react-dom";

const W = 144; // largura da prévia (w-36)
const H = 150; // altura aproximada da prévia, para decidir se abre para cima ou para baixo

/**
 * Mostra uma prévia pequena da foto do filtro ao passar o mouse sobre o
 * conteúdo (normalmente o código). A foto só carrega nessa hora.
 * A prévia fica fixa na tela (fora da tabela), para não ser cortada pela
 * borda de tabelas com rolagem; abre para baixo quando não cabe em cima.
 */
export function PhotoHover({ image, caption, children, className = "" }: { image: string | null; caption?: string; children: React.ReactNode; className?: string }) {
  const [pos, setPos] = useState<{ left: number; top?: number; bottom?: number } | null>(null);
  function show(e: React.MouseEvent<HTMLSpanElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const left = Math.max(8, Math.min(r.left, window.innerWidth - W - 8));
    setPos(r.top >= H + 8 ? { left, bottom: window.innerHeight - r.top + 8 } : { left, top: r.bottom + 8 });
  }
  return (
    <span className={`relative ${className}`} onMouseEnter={show} onMouseLeave={() => setPos(null)}>
      {children}
      {pos &&
        createPortal(
          <span
            style={{ ...pos, width: W }}
            className="pointer-events-none fixed z-50 flex flex-col items-center gap-1 rounded-lg border border-line bg-white p-2 font-sans text-xs font-normal text-muted shadow-lg"
          >
            {image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`/img/${image}-thumb.webp`} alt="" className="h-24 w-full object-contain" />
            ) : (
              <span className="flex h-16 w-full items-center justify-center rounded bg-paper">Foto em breve</span>
            )}
            {caption && <span className="text-center">{caption}</span>}
          </span>,
          document.body,
        )}
    </span>
  );
}
