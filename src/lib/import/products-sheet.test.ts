import assert from "node:assert/strict";
import { test } from "node:test";
import { parseProductSheets, parseSpecHeader } from "./products-sheet";

test("cabeçalho de especificação vira campo e unidade", () => {
  assert.deepEqual(parseSpecHeader("DIÂMETRO EXTERNO (mm)"), { key: "diametro-externo", label: "Diâmetro externo", unit: "mm" });
  assert.deepEqual(parseSpecHeader("PESO (Kg)"), { key: "peso", label: "Peso", unit: "kg" });
  assert.deepEqual(parseSpecHeader("ROSCA"), { key: "rosca", label: "Rosca", unit: null });
});

test("abas PRODUTOS e ESPECIFICAÇÕES", () => {
  const r = parseProductSheets([
    { name: "LEIA-ME", rows: [["texto"]] },
    {
      name: "PRODUTOS",
      rows: [["título"], ["CÓDIGO", "TIPO", "DESCRIÇÃO", "STATUS", "SUBSTITUÍDO POR", "EAN"], ["EX001", "ar", "", "", "", ""], ["FPL2204", "ar", "Painel", "fora de linha", "FPL2205", "789"]],
    },
    {
      name: "ESPECIFICAÇÕES",
      rows: [["título"], ["CÓDIGO", "ALTURA (mm)", "PESO (Kg)"], ["FCD2011", "100,5", "0,078"], ["FPL2204", "-", ""]],
    },
  ]);
  assert.equal(r.products.length, 1);
  assert.equal(r.products[0].position, "ar_primario");
  assert.equal(r.products[0].status, "fora_de_linha");
  assert.equal(r.products[0].replacedBy, "FPL2205");
  const fcd = r.specs.filter((s) => s.code === "FCD2011");
  assert.deepEqual(fcd.map((s) => [s.key, s.value, s.unit]), [["altura", "100,5", "mm"], ["peso", "0,078", "kg"]]);
  // "-" apaga, vazio não muda
  assert.deepEqual(r.specs.filter((s) => s.code === "FPL2204").map((s) => [s.key, s.value]), [["ean", "789"], ["altura", null]]);
});
