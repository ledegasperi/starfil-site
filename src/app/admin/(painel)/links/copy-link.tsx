"use client";
import { useState } from "react";

export function CopyLink({ url }: { url: string }) {
  const [done, setDone] = useState(false);
  return (
    <span className="flex min-w-0 flex-1 items-center gap-2">
      <input readOnly value={url} onFocus={(e) => e.target.select()} className="h-9 min-w-0 flex-1 rounded-md border border-line bg-white px-2 text-sm" />
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setDone(true);
            setTimeout(() => setDone(false), 2000);
          } catch {}
        }}
        className="h-9 shrink-0 rounded-md border border-line px-3 text-sm font-semibold hover:border-brand"
      >
        {done ? "Copiado ✓" : "Copiar"}
      </button>
    </span>
  );
}
