import { methods, makeKey, transform } from "./engine.js";
import { el, button, field } from "../shared/dom.js";
const defaults = {
  César: "3",
  Vigenère: "LABS",
  Affine: "5,8",
  Substitution: "QWERTYUIOPASDFGHJKLZXCVBNM",
  Transposition: "4",
  Playfair: "MONARCHIE",
  Enigma: "123 AAA",
};
export function mount(root, ctx) {
  const saved = ctx.project ?? {},
    select = el("select"),
    input = el("textarea", { value: saved.text ?? "SIGNAL", maxLength: 32000 }),
    key = el("textarea", { rows: 2 }),
    out = el("textarea", { readOnly: true }),
    signature = el("input"),
    note = el("p"),
    status = el("p", { role: "status" });
  for (const m of methods) select.append(el("option", { value: m }, m));
  select.value = methods.includes(saved.method) ? saved.method : "César";
  const generate = button("Générer une clé", async () => {
    try {
      key.value = JSON.stringify(await makeKey(select.value));
      status.textContent = "Clé générée dans ce navigateur.";
    } catch (e) {
      status.textContent = e.message;
    }
  });
  const decrypt = button("Déchiffrer", () => run(true)),
    encrypt = button("Chiffrer", () => run(false));
  function config() {
    const m = select.value,
      idx = methods.indexOf(m);
    key.value = defaults[m] ?? "";
    key.parentElement.hidden = !(m in defaults || idx >= 16);
    generate.hidden = idx < 16;
    signature.parentElement.hidden = m !== "ECDSA";
    decrypt.hidden = m.startsWith("SHA");
    encrypt.textContent =
      idx < 9 || idx === 16 || idx === 17
        ? "Chiffrer"
        : idx < 14
          ? "Encoder"
          : idx < 16
            ? "Calculer l’empreinte"
            : "Signer";
    decrypt.textContent =
      idx < 9 || idx === 16 || idx === 17
        ? "Déchiffrer"
        : idx < 14
          ? "Décoder"
          : "Vérifier";
    note.textContent =
      m === "Playfair"
        ? "La grille fusionne I et J. Les lettres de remplissage sont conservées au retour."
        : m === "Enigma"
          ? "Rotors I, II et III, réflecteur B, bagues A. Indiquez l’ordre puis les trois positions."
          : idx < 9
            ? "Chiffrement historique à clé connue."
            : idx < 14
              ? "L’encodage change la représentation des octets."
              : idx < 16
                ? "Une empreinte permet de comparer deux contenus."
                : "Les clés pédagogiques restent dans ce formulaire.";
    out.value = "";
  }
  async function run(reverse) {
    try {
      out.value = await transform(
        select.value,
        input.value,
        key.value,
        reverse,
        signature.value,
      );
      status.textContent = "Calcul terminé.";
      if (select.value === "ECDSA" && !reverse) signature.value = out.value;
      if (select.value === "SHA-256" && saved.method === "SHA-256")
        ctx.record(
          "Intégrité SHA-256",
          out.value ===
            "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
          "Empreinte obtenue : " + out.value,
        );
      if (saved.source === "morse" && select.value === "César" && reverse)
        ctx.record(
          "Relais Morse → César",
          out.value === "SIGNAL",
          "Résultat obtenu : " + out.value,
        );
    } catch (e) {
      out.value = "";
      status.textContent = "Calcul impossible. " + e.message;
    }
  }
  const file = el("input", { type: "file", accept: "text/plain,.txt" });
  file.onchange = async () => {
    const f = file.files[0];
    if (!f) return;
    if (f.size > 32000) {
      status.textContent = "Limite de 32 Ko.";
      return;
    }
    input.value = await f.text();
  };
  const download = button("Exporter la sortie", () => {
    if (!out.value) {
      status.textContent = "Calculez une sortie à exporter.";
      return;
    }
    const url = URL.createObjectURL(
      new Blob([out.value], { type: "text/plain;charset=utf-8" }),
    );
    const a = el("a", { href: url, download: "labs-message.txt" });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  });
  select.onchange = config;
  root.append(
    el(
      "div",
      { class: "bench" },
      el(
        "section",
        {},
        field("Procédé", select),
        note,
        field("Entrée", input),
        el("details", {}, el("summary", {}, "Importer un texte"), file),
        field("Paramètres / clé JWK", key),
        generate,
        field("Signature Base64", signature),
        el("div", { class: "actions" }, encrypt, decrypt),
      ),
      el(
        "section",
        {},
        field("Sortie", out),
        download,
        status,
        button("Transmettre au Morse", () => {
          if (out.value) ctx.transfer("morse", { text: out.value });
          else status.textContent = "Calculez une sortie à transmettre.";
        }),
        button("Sauvegarder l’entrée", () =>
          ctx.save({ method: select.value, text: input.value, parameter: Object.hasOwn(defaults, select.value) ? key.value : undefined }),
        ),
      ),
    ),
  );
  config();
  if (Object.hasOwn(defaults, select.value) && typeof saved.parameter === "string") key.value = saved.parameter;
}
