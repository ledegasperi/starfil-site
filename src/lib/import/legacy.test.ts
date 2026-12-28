import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizeCode, productSlug } from "@/lib/codes";
import { parseLegacyWorkbook, parseYear } from "./legacy";

test("normaliza códigos", () => {
  assert.equal(normalizeCode("HU 816/2 x"), "HU8162X");
  assert.equal(normalizeCode("fc47/1i"), "FC471I");
  assert.equal(productSlug("FC47/1i"), "fc47-1i");
});

test("lê anos nos formatos da planilha", () => {
  assert.deepEqual(parseYear("2012"), { year: 2012, month: null });
  assert.deepEqual(parseYear("89"), { year: 1989, month: null });
  assert.deepEqual(parseYear("05"), { year: 2005, month: null });
  assert.deepEqual(parseYear("39114"), { year: 2007, month: 2 });
  assert.deepEqual(parseYear("77>"), { year: 1977, month: null, openEnd: true });
  assert.deepEqual(parseYear("01/00"), { year: 2000, month: 1 });
  assert.deepEqual(parseYear(">"), { year: null, month: null });
  assert.equal(parseYear("JD6068T"), null);
});

const HEADER = ["MONTADORA", "MODELO", "MOTOR", "ANO DE", "ATÉ", "DESCRIÇÃO", "COMBUSTÍVEL", "LOCAL AR CABINE", "AR CABINE", "AR PRIMÁRIO", "AR SEGURANÇA", "LUBRIFICANTE", "COMBUSTÍVEL", "DIREÇÃO", "KIT"];

test("lê uma aba no formato padrão", () => {
  const r = parseLegacyWorkbook([
    {
      name: "AUTO",
      rows: [
        ["Encontre sua montadora"],
        HEADER,
        ["VOLKSWAGEN", "Gol", "1.0 8V", "2011", "2015", "G5", "Flex", "A", "FAC204", "FPL2204", "", "FLB1081i", "FC55i"],
        ["GENERAL MOTORS", "Monza", "2.0", "1982", ">", "", "Gasolina"],
      ],
    },
  ]);
  assert.equal(r.vehicles.length, 2);
  const gol = r.vehicles[0];
  assert.equal(gol.manufacturer, "Volkswagen");
  assert.equal(gol.fuel, "Flex");
  assert.equal(gol.cabinFilterLocation, "A");
  assert.deepEqual(gol.filters, [
    { position: "ar_cabine", code: "CAB204", oldCode: "FAC204" },
    { position: "ar_primario", code: "FPL2204" },
    { position: "lubrificante", code: "FLB1081i" },
    { position: "combustivel", code: "FC55i" },
  ]);
  assert.equal(r.vehicles[1].manufacturer, "Chevrolet");
  assert.equal(r.vehicles[1].yearTo, null);
  assert.ok(r.issues.some((i) => i.row === 4 && /sem nenhum código/i.test(i.message)));
});

test("aba sem MONTADORA: linhas com montadora na 1ª coluna são deslocadas", () => {
  const r = parseLegacyWorkbook([
    {
      name: "TRATOR",
      rows: [
        ["título"],
        HEADER.slice(1),
        ["8440", "MWM229/4", "85", ">", "", "-", "", "", "FPA192", "FSR805", "", "", "FH36"],
        ["JOHN DEERE", "1175", "JD6068T", "-", "-", "", "-", "", "FPA202", "FSR830"],
      ],
    },
  ]);
  assert.equal(r.vehicles[0].manufacturer, "Não informada");
  assert.equal(r.vehicles[0].yearFrom, 1985);
  assert.deepEqual(r.vehicles[0].filters.map((f) => f.position), ["ar_primario", "ar_seguranca", "direcao"]);
  assert.equal(r.vehicles[1].manufacturer, "John Deere");
  assert.equal(r.vehicles[1].engine, "JD6068T");
  assert.deepEqual(r.vehicles[1].filters, [
    { position: "ar_primario", code: "FPA202" },
    { position: "ar_seguranca", code: "FSR830" },
  ]);
});

test("tira o * (e o •) dos códigos em vez de descartá-los", () => {
  const r = parseLegacyWorkbook([
    { name: "TRATOR", rows: [HEADER, ["AGRALE", "1065", "OM352", "83", ">", "", "Diesel", "", "CAB351*", "FPA183", "FSR213*•", "", "", "", ""]] },
  ]);
  assert.deepEqual(
    r.vehicles[0].filters.map((f) => f.code),
    ["CAB351", "FPA183", "FSR213"],
  );
  assert.equal(r.issues.filter((i) => i.message.includes("suspeito")).length, 0);
});

test("planilha de uma aba só: a linha vem do nome do arquivo, e a coluna OUTROS pelo código", () => {
  const H = ["Montadora", "Modelo", "Motor", "Ano de", "Até", "Descrição", "Combustível", "Local Ar Cabine", "Ar Cabine", "Primário", "Secundário", "Lubrificante", "Combustível ", "Direção", "Outros"];
  const r = parseLegacyWorkbook(
    [
      {
        name: "Planilha1",
        rows: [
          H,
          ["AGRALE", "490", "MWM D229/4", "80", ">", "Trator", "-", "", "", "FPA195", "FSR820", "", "", "", "FPA195KIT"],
          ["NEW HOLLAND", "TC57", "", "", "", "Colheitadeira", "-", "", "CAB442*", "FPA4736", "", "", "", "", "CAB441*"],
        ],
      },
    ],
    { fileName: "Agrícola.xlsx" },
  );
  assert.deepEqual(r.vehicles.map((v) => [v.segment, v.version]), [["trator", null], ["colheitadeira", null]]);
  assert.deepEqual(r.vehicles[0].filters.map((f) => `${f.position}:${f.code}`), ["ar_primario:FPA195", "ar_seguranca:FSR820", "kit:FPA195KIT"]);
  assert.deepEqual(r.vehicles[1].filters.map((f) => `${f.position}:${f.code}`), ["ar_cabine:CAB442", "ar_primario:FPA4736", "ar_cabine:CAB441"]);
  const bus = parseLegacyWorkbook([{ name: "Planilha1", rows: [H, ["SCANIA", "K113", "DSC11", "1997", ">", "", "Diesel", "", "", "FPA184", "FSR840", "", "", "FH36", ""]] }], { fileName: "Ônibus.xlsx" });
  assert.equal(bus.vehicles[0].segment, "onibus");
  const auto = parseLegacyWorkbook([{ name: "Planilha1", rows: [H, ["FIAT", "Uno", "1.0", "2010", ">", "", "Flex", "", "", "FPL2201", "", "", "", "", ""]] }], { fileName: "Automóvel 1.xlsx" });
  assert.equal(auto.vehicles[0].segment, "auto");
});
