import assert from "node:assert/strict";
import { test } from "node:test";
import { parseBaseGeral, parseOriginalText, segmentFromApplicationType } from "./base-geral";

test("números originais nos formatos da base geral", () => {
  assert.deepEqual(parseOriginalText("360260A2 - Case"), [{ brand: "Case", code: "360260A2" }]);
  assert.deepEqual(parseOriginalText("ZF / 7632141102"), [{ brand: "ZF", code: "7632141102" }]);
  assert.deepEqual(
    parseOriginalText("New Holland: 89842392 / 9800633    JD: AT314164").map((o) => o.brand),
    ["New Holland", "New Holland", "John Deere"],
  );
  assert.deepEqual(parseOriginalText("CATERPILLAR1930589"), [{ brand: "Caterpillar", code: "1930589" }]);
});

test("tipo de aplicação com erro de digitação vira a linha certa", () => {
  assert.equal(segmentFromApplicationType("Indsutrial e Construção", ""), "industrial");
  assert.equal(segmentFromApplicationType("Cmainhões e Ônibus", "Ônibus"), "onibus");
  assert.equal(segmentFromApplicationType("Caminhões e Ônibus", "1938"), "caminhao");
  assert.equal(segmentFromApplicationType("Tradores e Colheitadeiras", "4292"), "trator");
  assert.equal(segmentFromApplicationType("Comercias Leves e Utilitários", ""), "auto");
});

test("tira o * do código, '-' fica vazio e linhas iguais não duplicam", () => {
  const header = ["Starfil", "Descrição", "Múltiplo", "EAN13", "Tipo de Aplicação", "Código Original", "Fabricante do Veiculo", "Descrição do Veiculo", "Modelo Veículo", "Motor", "Ano Inicial", "Ano Final", "Mann"];
  const row = ["FSR810*", "Filtro do Ar Secundário", "1", "7898611175087", "Tratores e Colheitadeiras", "20946104", "NEW HOLLAND", "1530", "-", "OM 352", "1978", ">", "-"];
  const r = parseBaseGeral([{ name: "Planilha1", rows: [header, row, row, ["", "Filtro do Ar", "", "7908882700014", "Leve", "", "FIAT", "Uno", "", "", "", "", ""]] }]);
  assert.equal(r.equiv.products[0].code, "FSR810");
  assert.equal(r.legacy.vehicles.length, 1);
  assert.equal(r.legacy.vehicles[0].version, null);
  assert.equal(r.legacy.vehicles[0].yearTo, null);
  assert.equal(r.equiv.products[0].refs.filter((x) => !x.isOriginal).length, 0);
  assert.equal(r.stats.rowsWithoutCode, 1);
});
