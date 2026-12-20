import test from "node:test";
import assert from "node:assert/strict";
import { frequency, reception } from "./engine.js";
test("VFO et seuil de réception", () => {
  assert.equal(frequency(145.5005), 145.501);
  assert.throws(() => frequency("x"));
  assert.deepEqual(reception(145.5, 145.5, 99), { level: 100, open: true });
  assert.deepEqual(reception(145.49, 145.5, 60), { level: 50, open: false });
  assert.equal(reception(144, 145.5, 0).open, false);
});
