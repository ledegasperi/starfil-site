import assert from "node:assert/strict";
import { test } from "node:test";
import { parseCompetitorCell, parseEquivalenceWorkbook, parseOriginals, positionFromType } from "./equivalences";

test("lê números originais com marca", () => {
  assert.deepEqual(parseOriginals("Citroen : 144499 Fiat : 1310636080 Peugeot : 1444A0"), [
    { brand: "Citroën", code: "144499" },
    { brand: "Fiat", code: "1310636080" },
    { brand: "Peugeot", code: "1444A0" },
  ]);
  assert.deepEqual(parseOriginals("Renault : 165003077R 165464877R"), [
    { brand: "Renault", code: "165003077R" },
    { brand: "Renault", code: "165464877R" },
  ]);
  assert.deepEqual(parseOriginals("FORD WD5T9601A"), [{ brand: "Ford", code: "WD5T9601A" }]);
  assert.deepEqual(parseOriginals("A9075283500"), [{ brand: "Montadora", code: "A9075283500" }]);
});

test("lê células de concorrente, inclusive com outra marca escrita", () => {
  assert.deepEqual(parseCompetitorCell("Mann", "C17278/1"), [{ brand: "Mann", code: "C17278/1" }]);
  assert.deepEqual(parseCompetitorCell("Tecfil", "HIFI SA 18197"), [{ brand: "Hifi", code: "SA 18197" }]);
  assert.deepEqual(parseCompetitorCell("Wega", "NEW HOLLAND 76303305\n6557616"), [
    { brand: "New Holland", code: "76303305" },
    { brand: "Wega", code: "6557616" },
  ]);
});

test("tipo vira posição", () => {
  assert.equal(positionFromType("Filtro do Ar Secundário/Segurança"), "ar_seguranca");
  assert.equal(positionFromType("Kit Filtro do Ar Primário e Secundário"), "kit");
  assert.equal(positionFromType("Filtro de Cabine/Ar Condicionado"), "ar_cabine");
  assert.equal(positionFromType("Filtro do Óleo Lubrificante Cartucho"), "lubrificante");
  assert.equal(positionFromType("Filtro Hidráulico Direção"), "direcao");
});

test("planilha: kit = primário antes de /KIT + segurança na linha seguinte", () => {
  const H = ["Código STARFIL", "LINHA", "TIPO", "Múltiplo", "APLICAÇÃO", "Nº ORIGINAL", "TECFIL", "MANN"];
  const KIT = "Kit Filtro do Ar Primário e Secundário";
  const r = parseEquivalenceWorkbook([
    {
      name: "Planilha1",
      rows: [
        H,
        ["FSR142", "Pesada", "Filtro do Ar Secundário/Segurança", "4", "Ford Cargo", "Ford : 123456", "ASR142", "CF100"],
        ["CAB008*", "Leve", "Filtro de Cabine/Ar Condicionado", "", "", "", "ACP008", ""],
        ["FPA184/KIT", "Pesada", KIT, "3", "Scania 111", "", "AP4650/1", ""],
        ["FSR840", "Pesada", KIT, "", "Scania 111", "", "AS840", ""],
        ["FPA197/KIT", "Pesada", KIT, "3", "MB L1218", "", "AP9836", ""],
        ["#NAME?", "Pesada", KIT, "", "MB L1218", "", "ASR142", ""],
      ],
    },
  ]);
  const by = new Map(r.products.map((p) => [p.code, p]));
  assert.equal(by.get("FSR142")!.packQty, 4);
  assert.equal(by.get("CAB008")!.refs.length, 1);
  const kit = by.get("FPA184/KIT")!;
  assert.equal(kit.position, "kit");
  assert.equal(kit.refs.length, 0);
  assert.deepEqual(kit.kitComponents, [
    { code: "FPA184", role: "primario" },
    { code: "FSR840", role: "seguranca" },
  ]);
  assert.equal(by.get("FPA184")!.position, "ar_primario");
  assert.deepEqual(by.get("FPA184")!.refs.map((x) => x.code), ["AP4650/1"]);
  assert.equal(by.get("FSR840")!.position, "ar_seguranca");
  // #NAME?: o segurança é achado pela equivalência ASR142
  assert.deepEqual(by.get("FPA197/KIT")!.kitComponents!.map((c) => c.code), ["FPA197", "FSR142"]);
  assert.equal(r.stats.kits, 2);
});

test("código CX é ignorado quando existe o código base", () => {
  const H = ["Código STARFIL", "LINHA", "TIPO", "Múltiplo", "APLICAÇÃO", "Nº ORIGINAL", "TECFIL"];
  const r = parseEquivalenceWorkbook([
    {
      name: "P",
      rows: [
        H,
        ["CAB204", "Leve", "Filtro de Cabine", "5", "", "", "ACP001"],
        ["CAB204CX60", "Leve", "Filtro de Cabine", "1", "", "", "ACP001"],
        ["CAB214", "Leve", "Filtro de Cabine", "5", "", "", ""],
        ["CAB214CX60", "Leve", "Filtro de Cabine", "1", "", "", "ACP126"],
        ["CAB999CX60", "Leve", "Filtro de Cabine", "1", "", "", "ACP002"],
      ],
    },
  ]);
  assert.deepEqual(r.products.map((p) => p.code), ["CAB204", "CAB214", "CAB999CX60"]);
  assert.deepEqual(r.products[0].refs, [{ brand: "Tecfil", code: "ACP001", isOriginal: false }]);
  assert.deepEqual(r.products[1].refs, [{ brand: "Tecfil", code: "ACP126", isOriginal: false }]);
  assert.ok(r.issues.some((i) => /não existe CAB999/.test(i.message)));
});

test("FAC antigo vira CAB", async () => {
  const { canonicalStarfilCode } = await import("@/lib/codes");
  assert.deepEqual(canonicalStarfilCode("FAC204"), { code: "CAB204", oldCode: "FAC204" });
  assert.deepEqual(canonicalStarfilCode("FAC811/9"), { code: "CAB811", oldCode: "FAC811/9" });
  assert.deepEqual(canonicalStarfilCode("FPL2204"), { code: "FPL2204", oldCode: null });
});

test("descobre a montadora do número original sem marca", async () => {
  const { inferOriginalBrands } = await import("./equivalences");
  const mk = (code: string, summary: string, refs: { brand: string; code: string }[]) => ({
    row: 1, sheet: "S", code, line: null, position: null, typeLabel: null, packQty: null,
    applicationSummary: summary, refs: refs.map((r) => ({ ...r, isOriginal: true })),
  });
  const products = [
    mk("A1", "SCANIA 124, VOLVO FH", [{ brand: "Scania", code: "1869993" }]),
    mk("A2", "SCANIA E VOLVO", [{ brand: "Montadora", code: "1869993" }]),
    mk("A3", "TOYOTA COROLLA, HILUX", [{ brand: "Montadora", code: "8713902150" }]),
    mk("A4", "MB : Sprinter, VW Crafter", [{ brand: "Montadora", code: "A6510901552" }]),
    mk("A5", "CITROEN C3 E PEUGEOT 208", [{ brand: "Montadora", code: "9835123980" }]),
  ];
  assert.equal(inferOriginalBrands(products), 3);
  assert.deepEqual(products.map((p) => p.refs[0].brand), ["Scania", "Scania", "Toyota", "Mercedes-Benz", "Montadora"]);
});
