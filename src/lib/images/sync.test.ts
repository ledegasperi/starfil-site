import assert from "node:assert/strict";
import { test } from "node:test";
import { parseImageName } from "./name";

test("lê o código e o tipo pelo nome do arquivo", () => {
  assert.deepEqual(parseImageName("FO007S.jpg"), { codeNorm: "FO007S", kind: "foto", sort: 1 });
  assert.deepEqual(parseImageName("FO007S_2.jpg"), { codeNorm: "FO007S", kind: "foto", sort: 2 });
  assert.deepEqual(parseImageName("FO007S_desenho.png"), { codeNorm: "FO007S", kind: "desenho", sort: 1 });
  assert.deepEqual(parseImageName("fo-007s.JPG"), { codeNorm: "FO007S", kind: "foto", sort: 1 });
  assert.deepEqual(parseImageName("FC47-1i.jpg"), { codeNorm: "FC471I", kind: "foto", sort: 1 });
  assert.equal(parseImageName("leia-me.txt"), null);
});
test("hífen faz parte do código", () => { assert.deepEqual(parseImageName("FC47-1.jpg"), { codeNorm: "FC471", kind: "foto", sort: 1 }); });
