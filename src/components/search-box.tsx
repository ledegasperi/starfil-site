/** Caixa de busca por código. Formulário GET simples: funciona sem JavaScript. */
export function SearchBox({ compact = false, defaultValue = "" }: { compact?: boolean; defaultValue?: string }) {
  if (compact) {
    return (
      <form action="/busca" role="search" className="flex gap-2">
        <label htmlFor="q-top" className="sr-only">Buscar por código</label>
        <input
          id="q-top"
          name="q"
          type="search"
          defaultValue={defaultValue}
          placeholder="Código ou veículo (ex.: C3 1.2)"
          className="h-11 min-w-0 flex-1 rounded-lg border border-line px-3 text-[15px] outline-none focus:border-brand"
        />
        <button type="submit" className="h-11 rounded-lg bg-ink px-4 text-sm font-semibold text-white hover:bg-brand">
          Buscar
        </button>
      </form>
    );
  }
  return (
    <form action="/busca" role="search" className="flex max-w-4xl flex-wrap gap-3">
      <label htmlFor="q-hero" className="sr-only">Buscar por código</label>
      <input
        id="q-hero"
        name="q"
        type="search"
        defaultValue={defaultValue}
        placeholder="Ex.: FPL2204, HU816/2X, Scania 124"
        className="h-15 min-w-0 flex-[1_1_380px] rounded-xl border-2 border-accent bg-white px-5 text-lg text-ink outline-none"
      />
      <button type="submit" className="h-15 rounded-xl bg-brand px-8 text-[17px] font-semibold text-white hover:bg-brand-dark">
        Buscar
      </button>
    </form>
  );
}
