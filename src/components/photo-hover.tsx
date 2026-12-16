"use client";
import { useState } from "react";

/**
 * Mostra uma prévia pequena da foto do filtro ao passar o mouse sobre o
 * conteúdo (normalmente o código). A foto só carrega nessa hora.
 */
export function PhotoHover({ image, caption, children, className = "" }: { image: string | null; caption?: string; children: React.ReactNode; className?: string }) {
  const [hover, setHover] = useState(false);
  return (
    <span className={`relative ${className}`} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      {children}
      {hover && (
        <span className="pointer-events-none absolute bottom-full left-0 z-20 mb-2 flex w-36 flex-col items-center gap-1 rounded-lg border border-line bg-white p-2 font-sans text-xs font-normal text-muted shadow-lg">
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/img/${image}-thumb.webp`} alt="" className="h-24 w-full object-contain" />
          ) : (
            <span className="flex h-16 w-full items-center justify-center rounded bg-paper">Foto em breve</span>
          )}
          {caption && <span className="text-center">{caption}</span>}
        </span>
      )}
    </span>
  );
}
