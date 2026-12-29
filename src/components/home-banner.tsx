"use client";
import Image from "next/image";
import { useEffect, useState } from "react";

export type Banner = { desktop: string; mobile?: string; alt: string; href?: string };

/**
 * Banner largo do topo da home. Mostra a arte inteira (sem cortar), na
 * proporção dela, e troca sozinho a cada 6 s quando houver mais de um.
 * Arte do computador 3:1 (2172 × 724); a do celular, em `mobile`, é 3:2.
 */
export function HomeBanner({ banners }: { banners: Banner[] }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (banners.length < 2) return;
    const t = setInterval(() => setI((n) => (n + 1) % banners.length), 6000);
    return () => clearInterval(t);
  }, [banners.length]);
  if (!banners.length) return null;
  const hasMobile = banners.every((b) => b.mobile);
  return (
    <section aria-label="Destaques" className="relative bg-[#20294d]">
      <div className={`relative mx-auto w-full max-w-[1920px] ${hasMobile ? "aspect-[3/2] sm:aspect-[3/1]" : "aspect-[3/1]"}`}>
        {banners.map((b, n) => {
          const img = (
            <>
              <Image
                src={b.desktop}
                alt={b.alt}
                fill
                priority={n === 0}
                sizes="(max-width: 1920px) 100vw, 1920px"
                className={`object-contain ${b.mobile ? "hidden sm:block" : ""}`}
              />
              {b.mobile && <Image src={b.mobile} alt={b.alt} fill priority={n === 0} sizes="100vw" className="object-contain sm:hidden" />}
            </>
          );
          return (
            <div
              key={b.desktop}
              aria-hidden={n !== i}
              className={`absolute inset-0 transition-opacity duration-700 ${n === i ? "opacity-100" : "pointer-events-none opacity-0"}`}
            >
              {b.href ? <a href={b.href}>{img}</a> : img}
            </div>
          );
        })}
      </div>
      {banners.length > 1 && (
        <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-2">
          {banners.map((b, n) => (
            <button
              key={b.desktop}
              type="button"
              aria-label={`Banner ${n + 1}`}
              onClick={() => setI(n)}
              className={`size-2.5 rounded-full ${n === i ? "bg-brand" : "bg-white/60"}`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
