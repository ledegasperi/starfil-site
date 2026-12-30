"use client";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

type Suggestion = { group: string; label: string; detail?: string; href: string };

/**
 * Caixa de busca com sugestões enquanto digita (códigos, montadoras, veículos,
 * marcas). Continua sendo um formulário GET para /busca: funciona sem JavaScript.
 */
export function SearchBox({ compact = false, small = false, short = false, defaultValue = "" }: { compact?: boolean; small?: boolean; short?: boolean; defaultValue?: string }) {
  const router = useRouter();
  const listId = useId();
  const [value, setValue] = useState(defaultValue);
  const [items, setItems] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const boxRef = useRef<HTMLFormElement>(null);
  // No celular a frase inteira não cabe no campo: usa a versão curta
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const update = () => setNarrow(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const q = value.trim();
    if (q.length < 2) return;
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/sugestoes?q=${encodeURIComponent(q)}`, { signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : []))
        .then((data: Suggestion[]) => {
          setItems(data);
          setActive(-1);
        })
        .catch(() => {});
    }, 150);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [value]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const show = open && value.trim().length >= 2 && items.length > 0;

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!show) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => (a + 1) % items.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (a <= 0 ? items.length - 1 : a - 1));
    } else if (e.key === "Enter" && active >= 0) {
      e.preventDefault();
      setOpen(false);
      router.push(items[active].href);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  const inputId = compact ? "q-top" : "q-hero";
  const input = (
    <input
      id={inputId}
      name="q"
      type="search"
      autoComplete="off"
      role="combobox"
      aria-expanded={show}
      aria-controls={listId}
      aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
      value={value}
      onChange={(e) => {
        setValue(e.target.value);
        setOpen(true);
      }}
      onFocus={() => setOpen(true)}
      onKeyDown={onKeyDown}
      aria-label={compact ? "Buscar filtro por código, montadora ou veículo" : undefined}
      placeholder={
        compact
          ? "Código ou veículo"
          : narrow || short
            ? "Código, marca ou modelo do veículo"
            : "Encontre seu filtro pesquisando por código, marca ou modelo do veículo."
      }
      className={
        compact
          ? "h-11 w-full min-w-0 rounded-lg border border-line px-3 text-[15px] outline-none focus:border-brand"
          : `${small ? "h-12" : "h-15"} w-full min-w-0 rounded-xl border-2 border-accent bg-white px-5 text-base text-ink outline-none placeholder:text-[15px] sm:text-lg`
      }
    />
  );

  const list = show && (
    <ul
      id={listId}
      role="listbox"
      className="absolute left-0 right-0 top-full z-50 mt-1 max-h-[70vh] overflow-y-auto rounded-xl border border-line bg-white py-1 text-left text-ink shadow-lg"
    >
      {items.map((s, i) => {
        const header = i === 0 || items[i - 1].group !== s.group;
        return (
          <li key={`${s.href}-${i}`} role="presentation">
            {header && <div className="px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wider text-muted">{s.group}</div>}
            <a
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              href={s.href}
              onClick={() => setOpen(false)}
              onMouseEnter={() => setActive(i)}
              className={`flex flex-col px-3 py-2 no-underline ${i === active ? "bg-paper" : ""}`}
            >
              <span className="font-semibold">{s.label}</span>
              {s.detail && <span className="truncate text-sm text-muted">{s.detail}</span>}
            </a>
          </li>
        );
      })}
    </ul>
  );

  if (compact) {
    return (
      <form ref={boxRef} action="/busca" role="search" className="relative flex gap-2">
        <label htmlFor={inputId} className="sr-only">
          Buscar
        </label>
        <div className="relative min-w-0 flex-1">{input}</div>
        <button type="submit" className="h-11 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark">
          Buscar
        </button>
        {list}
      </form>
    );
  }
  return (
    <form ref={boxRef} action="/busca" role="search" className={`relative flex flex-wrap gap-3 ${small ? "" : "max-w-4xl"}`}>
      <label htmlFor={inputId} className="sr-only">
        Buscar
      </label>
      <div className="relative min-w-0 flex-[1_1_280px]">{input}</div>
      <button type="submit" className={`${small ? "h-12 px-6 text-[15px]" : "h-15 px-8 text-[17px]"} rounded-xl bg-brand font-semibold text-white hover:bg-brand-dark`}>
        Buscar
      </button>
      {list}
    </form>
  );
}
