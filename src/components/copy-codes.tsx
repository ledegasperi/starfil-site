"use client";
import { useState } from "react";

/** Copia os códigos do veículo num texto pronto para colar (pedido, WhatsApp). */
export function CopyCodes({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 2000);
        } catch {}
      }}
      className="rounded-md border border-line px-3 py-1.5 text-sm font-semibold hover:border-brand"
    >
      {done ? "Copiado ✓" : "Copiar códigos"}
    </button>
  );
}
