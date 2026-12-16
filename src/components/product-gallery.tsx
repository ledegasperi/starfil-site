"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export type GalleryImage = { id: number; hash: string; alt: string; label: string };

const src = (hash: string, size: "thumb" | "card" | "zoom") => `/img/${hash}-${size}.webp`;

/**
 * Galeria do produto: miniaturas trocam a foto principal; clicar na foto abre
 * a ampliação por cima da página (fecha no X, no Esc, clicando fora ou
 * arrastando para baixo no celular). Setas e arrastar para o lado trocam de
 * foto; clicar na foto ampliada dá zoom de 2,5x, que acompanha o ponteiro.
 */
export function ProductGallery({ images }: { images: GalleryImage[] }) {
  const [current, setCurrent] = useState(0);
  const [open, setOpen] = useState(false);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const many = images.length > 1;

  const go = useCallback(
    (delta: number) => {
      setZoom(null);
      setCurrent((c) => (c + delta + images.length) % images.length);
    },
    [images.length],
  );

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, go]);

  const img = images[current];
  const close = () => {
    setZoom(null);
    setOpen(false);
  };

  return (
    <div className="flex flex-col gap-3">
      <a
        href={src(img.hash, "zoom")}
        onClick={(e) => {
          e.preventDefault();
          setOpen(true);
        }}
        className="group relative block cursor-zoom-in overflow-hidden rounded-xl border border-line bg-white"
        aria-label="Ampliar foto"
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- já otimizada no servidor */}
        <img
          src={src(img.hash, "card")}
          srcSet={`${src(img.hash, "card")} 640w, ${src(img.hash, "zoom")} 1400w`}
          sizes="(min-width: 768px) 45vw, 100vw"
          width={640}
          height={480}
          alt={img.alt}
          className="aspect-[4/3] w-full object-contain"
        />
        <span className="pointer-events-none absolute bottom-3 right-3 rounded-full bg-ink/80 px-3 py-1 text-xs font-semibold text-white opacity-90 group-hover:opacity-100">
          Ampliar
        </span>
      </a>

      {many && (
        <ul className="flex flex-wrap gap-2">
          {images.map((im, i) => (
            <li key={im.id}>
              <button
                type="button"
                onClick={() => setCurrent(i)}
                aria-label={im.label}
                aria-current={i === current}
                className={`block overflow-hidden rounded-lg border-2 bg-white ${i === current ? "border-brand" : "border-line"}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src(im.hash, "thumb")} width={96} height={72} loading="lazy" alt="" className="h-[72px] w-24 object-contain" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <dialog
        ref={dialogRef}
        onClose={close}
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
        aria-label={img.alt}
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-transparent p-0 backdrop:bg-ink/90"
      >
        <div
          className="relative flex h-full w-full items-center justify-center"
          onClick={(e) => {
            if (e.target === e.currentTarget) close();
          }}
          onTouchStart={(e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
          onTouchEnd={(e) => {
            const t = touch.current;
            touch.current = null;
            if (!t || zoom) return;
            const dx = e.changedTouches[0].clientX - t.x;
            const dy = e.changedTouches[0].clientY - t.y;
            if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) && many) go(dx < 0 ? 1 : -1);
            else if (dy > 80 && Math.abs(dy) > Math.abs(dx)) close();
          }}
        >
          <div className="relative h-[85vh] w-[92vw] max-w-6xl overflow-hidden rounded-xl bg-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src(img.hash, "zoom")}
              alt={img.alt}
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                setZoom((z) => (z ? null : { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 }));
              }}
              onMouseMove={(e) => {
                if (!zoom) return;
                const r = e.currentTarget.getBoundingClientRect();
                setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
              }}
              style={zoom ? { transform: "scale(2.5)", transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
              className={`h-full w-full object-contain transition-transform duration-150 ${zoom ? "cursor-zoom-out" : "cursor-zoom-in"}`}
            />
          </div>

          <button
            type="button"
            onClick={close}
            aria-label="Fechar"
            className="absolute right-4 top-4 flex h-12 w-12 items-center justify-center rounded-full bg-white text-2xl font-bold text-ink shadow-lg hover:bg-accent"
          >
            ×
          </button>
          {many && (
            <>
              <button
                type="button"
                onClick={() => go(-1)}
                aria-label="Foto anterior"
                className="absolute left-3 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white text-2xl text-ink shadow-lg hover:bg-accent"
              >
                ‹
              </button>
              <button
                type="button"
                onClick={() => go(1)}
                aria-label="Próxima foto"
                className="absolute right-3 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white text-2xl text-ink shadow-lg hover:bg-accent"
              >
                ›
              </button>
            </>
          )}
          <p className="absolute bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-ink/80 px-4 py-1.5 text-sm text-white">
            {img.label === "Desenho técnico" ? "Desenho técnico · " : ""}
            {many ? `${current + 1} de ${images.length} · ` : ""}
            {zoom ? "toque para afastar" : "toque na foto para aproximar"}
          </p>
        </div>
      </dialog>
    </div>
  );
}
