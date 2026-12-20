import test from "node:test";
import assert from "node:assert/strict";
import { evaluate, transition, scan } from "./engine.js";
test("XOR et rejet des boucles", () => {
  const nodes = [
    { id: "a", type: "INPUT" },
    { id: "b", type: "INPUT" },
    { id: "q", type: "XOR", in: ["a", "b"] },
  ];
  for (const a of [true, false])
    for (const b of [true, false])
      assert.equal(evaluate(nodes, { a, b }).state.q, a !== b);
  nodes[2].in[0] = "q";
  assert.throws(() => evaluate(nodes));
});
test("mémoire D sur front montant", () => {
  const nodes = [
    { id: "A", type: "INPUT" },
    { id: "C", type: "INPUT" },
    { id: "Q", type: "D", in: ["A", "C"] },
  ];
  const x = evaluate(nodes, { A: true, C: true });
  assert.equal(evaluate(nodes, { A: false, C: true }, 1, x.next).state.Q, true);
});
test("TON et reset du temps", () => {
  const p = [{ out: "Q", op: "TON", contacts: [{ name: "A" }], ms: 200 }];
  let m = scan(p, { A: true });
  assert.equal(m.Q, false);
  m = scan(p, { A: true }, m);
  assert.equal(m.Q, true);
  assert.equal(scan(p, { A: false }, m).Q, false);
});
test("Grafcet • divergence et convergence synchronisées", () => {
  const p = [
    { from: ["S"], to: ["A", "B"], when: "go" },
    { from: ["A", "B"], to: ["S"], when: "stop" },
  ];
  assert.deepEqual(transition(["S"], p, { go: true, stop: true }), ["A", "B"]);
  assert.deepEqual(transition(["A", "B"], p, { stop: true }), ["S"]);
});
import { plant } from "./engine.js";
test("convoyeur et niveau pilotés par sorties", () => {
  let m = { speed: 0, position: 99, level: 99, count: 0 };
  m = plant(m, { Moteur: true, Pompe: true }, 1000);
  assert.deepEqual(m, { speed: 1, position: 19, level: 100, count: 1 });
  assert.equal(plant(m, { Vanne: true }, 1000).level, 70);
});
test("compteur sur fronts montants et reset prioritaire", () => {
  const p = [
    { id: "A", type: "INPUT" },
    { id: "B", type: "INPUT" },
    { id: "N", type: "COUNTER", in: ["A", "B"] },
  ];
  let m = evaluate(p, { B: true }).next;
  assert.equal(m.N, 1);
  m = evaluate(p, { B: true }, 1, m).next;
  assert.equal(m.N, 1);
  assert.equal(evaluate(p, { A: true }, 2, m).next.N, 0);
});
