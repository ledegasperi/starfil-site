"use client";
import { useState } from "react";
import { excluirLink } from "./actions";

/** Excluir pede um segundo clique para confirmar. */
export function DeleteLink({ id }: { id: number }) {
  const [confirm, setConfirm] = useState(false);
  if (!confirm)
    return (
      <button type="button" onClick={() => setConfirm(true)} className="h-9 rounded-md border border-line px-3 text-sm text-muted hover:border-brand hover:text-brand">
        Excluir
      </button>
    );
  return (
    <form action={excluirLink} className="flex items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <button type="submit" className="h-9 rounded-md bg-brand px-3 text-sm font-semibold text-white hover:bg-brand-dark">
        Confirmar exclusão
      </button>
      <button type="button" onClick={() => setConfirm(false)} className="h-9 px-2 text-sm text-muted hover:text-ink">
        Voltar
      </button>
    </form>
  );
}
