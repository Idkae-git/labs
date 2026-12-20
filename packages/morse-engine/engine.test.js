import test from "node:test";
import assert from "node:assert/strict";
import { encode, decode, unit, pulses, appendKey } from "./engine.js";
test("Alphabet, accents et mots", () => {
  assert.equal(encode("été SOS"), " . - . / ... --- ...".trim());
  assert.equal(decode(encode("QSL 73")), "QSL 73");
  assert.throws(() => encode("@"));
});
test("Durées et espaces internationaux", () =>
  assert.deepEqual(pulses(".- . / -"), [
    [0, 1],
    [2, 3],
    [8, 1],
    [16, 3],
  ]));
test("Interprétation des appuis et relâchements", () => {
  const u = unit(20);
  assert.equal(u, 60);
  assert.equal(appendKey(".", 3 * u, u, u), ".-");
  assert.equal(appendKey(".", u, 3 * u, u), ". .");
  assert.equal(appendKey(".", u, 7 * u, u), ". / .");
});
