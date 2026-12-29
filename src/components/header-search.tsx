"use client";
import { usePathname } from "next/navigation";
import { SearchBox } from "@/components/search-box";

/** Busca pequena do cabeçalho. Na home ela some, porque a faixa azul já tem a busca (pedido do Leandro, 29/12). */
export function HeaderSearch() {
  if (usePathname() === "/") return null;
  return (
    <div className="w-full md:ml-auto md:w-64 lg:w-72">
      <SearchBox compact />
    </div>
  );
}
