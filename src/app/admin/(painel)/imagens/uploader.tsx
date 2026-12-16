"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { UploadResult } from "@/lib/images/sync";
import { enviarFoto } from "./actions";

const MAX_BYTES = 4 * 1024 * 1024;

/** Fotos acima de 4 MB são reduzidas no navegador (lado maior 2400 px) antes do envio. */
async function shrink(file: File): Promise<Blob> {
  if (file.size <= MAX_BYTES) return file;
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error("falha ao reduzir"))), "image/webp", 0.92));
}

const LABEL: Record<UploadResult["status"], string> = {
  ok: "enviada",
  "sem-produto": "nenhum produto com esse código",
  "nome-invalido": "nome fora do padrão (CODIGO.jpg, CODIGO_2.jpg, CODIGO_desenho.jpg)",
  erro: "erro",
};

export function Uploader() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<UploadResult[]>([]);

  async function send(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setResults([]);
    for (const file of Array.from(files)) {
      let r: UploadResult;
      try {
        const fd = new FormData();
        fd.set("foto", await shrink(file), file.name);
        fd.set("nome", file.name);
        r = await enviarFoto(fd);
      } catch {
        r = { file: file.name, status: "erro", message: "Falha no envio" };
      }
      setResults((prev) => [...prev, r]);
    }
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-line p-5">
      <h2 className="font-display text-lg font-bold">Enviar fotos</h2>
      <p className="text-sm text-muted">
        Mesmo padrão de nome do FTP: FPL2204.jpg (principal), FPL2204_2.jpg (adicionais), FPL2204_desenho.png (desenho). JPG, PNG ou
        WebP. Pode escolher várias de uma vez. Enviar de novo com o mesmo nome substitui a foto.
      </p>
      <label className="flex flex-col gap-2 text-sm font-medium">
        Fotos
        <input
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          disabled={busy}
          onChange={(e) => {
            void send(e.currentTarget.files);
            e.currentTarget.value = "";
          }}
          className="text-base"
        />
      </label>
      {busy && <p role="status" className="text-sm">Enviando {results.length + 1}…</p>}
      {results.length > 0 && (
        <ul className="flex flex-col gap-1 text-sm">
          {results.map((r, i) => (
            <li key={i} className={r.status === "ok" ? "text-green-800" : "text-brand-dark"}>
              <span className="font-mono">{r.file}</span>: {r.status === "ok" ? `${LABEL.ok} para ${r.code}` : (r.message ?? LABEL[r.status])}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
