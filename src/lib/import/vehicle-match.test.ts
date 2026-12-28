import assert from "node:assert/strict";
import { test } from "node:test";
import { buildVehicleIndex, diffFilters } from "./vehicle-match";

const v = (id: number, model: string, engine: string | null, year: number | null, version: string | null = null) => ({
  id, segment: "caminhao" as const, manufacturerId: 1, model, engine, version, yearFrom: year, exactKey: `k${id}`,
});

test("casa por montadora, modelo, motor e ano, ignorando espaços e pontuação", () => {
  const idx = buildVehicleIndex([v(1, "OF 1418", "OM 904 LA", 2004), v(2, "Gol", "1.0 8V", 2011, "G5"), v(3, "Gol", "1.0 8V", 2011, "G6")]);
  assert.deepEqual(idx.match({ manufacturerId: 1, model: "OF1418", engine: "OM904LA", version: "Euro 5", yearFrom: 2004, exactKey: null }), [1]);
  // sem versão na planilha: vale para todas as versões do site
  assert.deepEqual(idx.match({ manufacturerId: 1, model: "GOL", engine: "1.0 8v", version: null, yearFrom: 2011, exactKey: null }), [2, 3]);
  // com a versão: só a dela
  assert.deepEqual(idx.match({ manufacturerId: 1, model: "Gol", engine: "1.0 8V", version: "g6", yearFrom: 2011, exactKey: null }), [3]);
  assert.deepEqual(idx.match({ manufacturerId: 1, model: "Gol", engine: "1.6", version: null, yearFrom: 2011, exactKey: null }), []);
  assert.deepEqual(idx.match({ manufacturerId: null, model: "Gol", engine: "1.0 8V", version: null, yearFrom: 2011, exactKey: null }), []);
});

test("diferença de filtros: novo, conflito e o mesmo código em outro tipo", () => {
  const db = [
    { vehicleId: 1, productId: 10, position: "ar_seguranca" as const },
    { vehicleId: 1, productId: 20, position: "hidraulico" as const },
  ];
  const d = diffFilters(
    [
      { productId: 11, position: "ar_seguranca" },
      { productId: 20, position: "direcao" },
      { productId: 30, position: "kit" },
    ],
    db,
  );
  assert.deepEqual(d, { added: 2, conflicts: 1, missing: 1 });
});
