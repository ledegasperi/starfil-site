/** Espaço reservado do banner da home, com a medida da arte que o Leandro vai criar. */
export function BannerSlot({ desktop, mobile, className = "" }: { desktop: string; mobile: string; className?: string }) {
  return (
    <div className={`relative overflow-hidden bg-[repeating-linear-gradient(135deg,#ece8e0_0_14px,#f4f2ee_14px_28px)] ${className}`}>
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-center text-muted">
        <span className="font-display text-xl font-bold text-ink sm:text-2xl">Banner</span>
        <span className="hidden text-sm sm:block">Arte do computador: {desktop}</span>
        <span className="text-sm sm:hidden">Arte do celular: {mobile}</span>
        <span className="text-xs">Troca sozinho quando houver mais de um</span>
      </div>
      <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-2" aria-hidden>
        <span className="size-2.5 rounded-full bg-brand" />
        <span className="size-2.5 rounded-full bg-ink/25" />
        <span className="size-2.5 rounded-full bg-ink/25" />
      </div>
    </div>
  );
}
