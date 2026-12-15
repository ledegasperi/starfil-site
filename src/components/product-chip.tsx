import Link from "next/link";
import { STATUS_LABELS } from "@/lib/labels";

export function ProductChip({ code, slug, status }: { code: string; slug: string; status?: string }) {
  const off = status === "fora_de_linha";
  return (
    <Link
      href={`/produto/${slug}`}
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-display text-[15px] font-bold no-underline hover:border-brand hover:text-brand-dark ${
        off ? "border-line text-muted line-through" : "border-line text-ink"
      }`}
      title={status ? STATUS_LABELS[status as keyof typeof STATUS_LABELS] : undefined}
    >
      {code}
    </Link>
  );
}
