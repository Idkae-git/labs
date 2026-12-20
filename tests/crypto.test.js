import test from "node:test";
import assert from "node:assert/strict";
import {
  historical,
  transform,
  makeKey,
} from "../packages/crypto-engine/engine.js";
import {
  assess,
  missions,
  validateMission,
} from "../packages/learning-engine/index.js";
for (const [method, key, clear, cipher] of [
  ["César", "3", "SIGNAL", "VLJQDO"],
  ["Vigenère", "LEMON", "ATTACKATDAWN", "LXFOPVEFRNHR"],
  ["Affine", "5,8", "AFFINECIPHER", "IHHWVCSWFRCP"],
  ["Enigma", "123 AAA", "AAAAA", "BDZGO"],
  [
    "Playfair",
    "PLAYFAIR EXAMPLE".replace(" ", ""),
    "HIDETHEGOLD",
    "BMODZBXDNAGE",
  ],
]) {
  test(method, () => {
    assert.equal(historical(method, clear, key), cipher);
    assert.equal(
      historical(method, cipher, key, true),
      clear + (method === "Playfair" ? "X" : ""),
    );
  });
}
test("Encodages et empreinte", async () => {
  for (const method of ["Base64", "UTF-8", "Hexadécimal", "Binaire"])
    assert.equal(
      await transform(method, await transform(method, "été"), "", true),
      "été",
    );
  assert.equal(
    await transform("SHA-256", "abc"),
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  );
});
for (const method of ["AES-GCM", "RSA-OAEP", "ECDSA"])
  test(method, async () => {
    const key = JSON.stringify(await makeKey(method)),
      out = await transform(method, "SIGNAL", key);
    if (method === "ECDSA") {
      assert.equal(
        await transform(method, "SIGNAL", key, true, out),
        "Signature valide",
      );
      assert.equal(
        await transform(method, "autre", key, true, out),
        "Signature invalide",
      );
    } else assert.equal(await transform(method, out, key, true), "SIGNAL");
  });
test("Missions déclaratives", () => {
  for (const m of missions) {
    assert.equal(validateMission(m), m);
    assert.equal(assess(m, m.skill, true), "réussie");
    assert.equal(assess(m, "autre", true), null);
  }
  assert.throws(() => validateMission({}));
});
