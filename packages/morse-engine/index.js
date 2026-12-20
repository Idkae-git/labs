import { alphabet, encode, decode, unit, pulses, appendKey } from "./engine.js";
import { Sound } from "./sound.js";
import { station } from "./station.js";
export function mount(root, context) {
  root.innerHTML = `<link rel="stylesheet" href="/packages/morse-engine/station.css"><section class="tx-work"><header><small>STATION TÉLÉGRAPHIQUE</small><h2>Atelier Morse</h2></header><label>Message <textarea data-k="text" maxlength="400"></textarea></label><div><button data-k="encode">Encoder</button> <button data-k="play">Écouter le code</button> <button data-k="decode">Décoder</button></div><label>Signal · séparer les mots par / <textarea data-k="code" maxlength="2400"></textarea></label><label>Vitesse <input data-k="speed" type="number" min="5" max="60" value="15"> mots/min</label> <label>Tonalité <input data-k="hz" type="number" min="200" max="1200" value="620"> Hz</label><label>Manipulation <select data-k="manip"><option value="straight">Pioche · durée manuelle</option><option value="paddle">Palettes · signes calibrés</option></select></label><p data-k="paddles" hidden><button data-k="dot">Point</button> <button data-k="dash">Trait</button></p><p><button data-k="key" style="touch-action:none">Manipulateur · maintenir</button> <button data-k="clear">Effacer le signal</button> <label><input data-k="auto" type="checkbox" checked> Traduction automatique</label></p><details><summary>Alphabet interactif</summary><div data-k="letters"></div></details><h3>Entraînement</h3><label>Difficulté <select data-k="difficulty"><option value="1">Découverte · 1 lettre</option><option value="3">Pratique · 3 lettres</option><option value="5">Avancé · 5 lettres</option></select></label><button data-k="listen">Reconnaître une lettre</button> <button data-k="emit">Émettre une lettre</button> <input data-k="answer" aria-label="Réponse à l’écoute" maxlength="5"> <button data-k="check">Vérifier</button><p data-k="exercise"></p><output data-k="stats"></output><h3>Fréquence CW et salons</h3><label>Salon <input data-k="room" maxlength="45" value="public"></label> <label>Correspondant privé (identifiant facultatif) <input data-k="peer" type="number" min="1"></label> <button data-k="join">Rejoindre</button><pre data-k="rx"></pre><button data-k="rxCrypto" disabled>Ouvrir la dernière réception dans Crypto Lab</button><p><button data-k="save">Sauvegarder</button> <button data-k="crypto">Vers Crypto Lab</button></p><output data-k="status" role="status"></output></section>`;
  const q = (k) => root.querySelector('[data-k="' + k + '"]'),
    sound = new Sound();
  const p = context.project ?? {};
  q("text").value = p.text ?? "SOS";
  q("code").value = p.code ?? (p.text ? "" : encode("SOS"));
  q("speed").value = p.speed ?? 15;
  q("hz").value = p.hz ?? 620;
  if (p.room) q("room").value = p.room;
  const receiveSound = new Sound();
  const tell = (s) => (q("status").textContent = s);
  const act = (k, f) =>
    (q(k).onclick = () =>
      Promise.resolve()
        .then(f)
        .catch((e) => tell(e.message)));
  const ms = () => unit(+q("speed").value),
    hz = () => Math.min(1200, Math.max(200, +q("hz").value || 620));
  let keyed = "",
    firstPress = null,
    lastRelease = null,
    received = "",
    link,
    down = null,
    last = -Infinity,
    stop,
    target,
    kind,
    closed = false;
  async function play(code) {
    if (!/^[.\- /]*$/.test(code)) throw Error("Code invalide");
    sound.close();
    await sound.start();
    if (closed) return;
    for (const [at, n] of pulses(code))
      sound.tone(hz(), (at * ms()) / 1000, (n * ms()) / 1000);
  }
  act("encode", () => (q("code").value = encode(q("text").value)));
  act("decode", () => (q("text").value = decode(q("code").value)));
  act("play", () => play(q("code").value));
  for (const [letter, code] of Object.entries(alphabet)) {
    let b = document.createElement("button");
    b.textContent = letter + " " + code;
    b.onclick = () => play(code).catch((e) => tell(e.message));
    q("letters").append(b);
  }
  async function press() {
    if (down !== null) return;
    const start = (down = performance.now());
    if (kind === "emit" && target && firstPress === null) firstPress = start;
    link
      ?.send("KEY", { down: true, wpm: 1200 / ms() })
      .catch((e) => tell(e.message));
    try {
      await sound.start();
      if (!closed && down === start) stop = sound.tone(hz());
    } catch (e) {
      tell(e.message);
    }
  }
  function release() {
    if (down === null) return;
    stop?.();
    stop = null;
    const now = performance.now();
    if (kind === "emit" && target) {
      keyed = appendKey(keyed, now - down, down - last, ms()).slice(-2400);
      lastRelease = now;
    }
    q("code").value = appendKey(
      q("code").value,
      now - down,
      down - last,
      ms(),
    ).slice(-2400);
    down = null;
    last = now;
    if (q("auto").checked) q("text").value = decode(q("code").value);
    link
      ?.send("KEY", { down: false, wpm: 1200 / ms() })
      .catch((e) => tell(e.message));
  }
  let busy = false;
  for (const [k, n] of [
    ["dot", 1],
    ["dash", 3],
  ])
    act(k, async () => {
      if (busy) return;
      busy = true;
      try {
        await press();
        await new Promise((r) => setTimeout(r, n * ms()));
        if (!closed) release();
      } finally {
        busy = false;
      }
    });
  q("manip").onchange = () => {
    q("paddles").hidden = q("manip").value !== "paddle";
    q("key").hidden = !q("paddles").hidden;
  };
  const key = q("key");
  key.onpointerdown = (e) => {
    key.setPointerCapture(e.pointerId);
    press();
  };
  key.onpointerup = key.onlostpointercapture = release;
  key.onkeydown = (e) => {
    if (e.code === "Space") {
      e.preventDefault();
      press();
    }
  };
  key.onkeyup = (e) => {
    if (e.code === "Space") release();
  };
  window.addEventListener("blur", release);
  act("clear", () => {
    q("code").value = "";
    last = -Infinity;
  });
  for (const k of ["listen", "emit"])
    act(k, async () => {
      kind = k;
      keyed = "";
      firstPress = lastRelease = null;
      target = Array.from({ length: Number(q("difficulty").value) }, () =>
        String.fromCharCode(65 + Math.floor(Math.random() * 26)),
      ).join("");
      q("answer").value = "";
      q("code").value = "";
      q("exercise").textContent =
        k === "emit" ? "Transmettre " + target : "Saisir la séquence entendue.";
      if (k === "listen") await play(encode(target));
    });
  let attempts = 0,
    passed = 0;
  act("check", () => {
    if (!target) return tell("Démarrez un exercice.");
    const result =
      kind === "emit" ? decode(keyed) : q("answer").value.trim().toUpperCase();
    const ok = result === target;
    attempts++;
    if (ok) passed++;
    q("stats").textContent =
      passed +
      " / " +
      attempts +
      " séquences exactes · " +
      Math.round((100 * passed) / attempts) +
      " %";
    tell(
      (ok ? "Réussi" : "À reprendre") +
        " · attendu " +
        target +
        " · obtenu " +
        result,
    );
    const times = pulses(keyed);
    let pace = "";
    if (kind === "emit" && times.length && lastRelease > firstPress) {
      const [at, n] = times.at(-1);
      pace =
        " · cadence estimée " +
        Math.round((1200 * (at + n)) / (lastRelease - firstPress)) +
        " mots/min";
      q("stats").textContent += pace;
    }
    context.record(
      "Morse · " + (kind === "emit" ? "émission" : "écoute"),
      ok,
      "Séquence " + target + pace,
    );
    target = null;
  });
  act("join", async () => {
    if (!context.user) return tell("Connectez-vous pour transmettre.");
    const id = q("room").value.trim().toLowerCase();
    if (!/^[a-zA-Z0-9_-]{1,45}$/.test(id)) throw Error("Nom de salon invalide");
    await receiveSound.start();
    link?.close();
    const streams = new Map();
    const other = Number(q("peer").value);
    if (other === Number(context.user.id))
      throw Error("Choisissez un autre correspondant");
    const channel = other
      ? "morse-dm-" +
        [other, Number(context.user.id)].sort((a, b) => a - b).join("-")
      : "morse-" + id;
    if (closed) return;
    link = station(
      channel,
      (e) => {
        if (e.type === "SYMBOL") {
          const d = e.data;
          if (Number(e.from) !== Number(context.user.id))
            receiveSound.tone(
              hz(),
              0,
              (unit(d.wpm) * (d.symbol === "-" ? 3 : 1)) / 1000,
            );
          const code = appendKey(
            streams.get(e.from) || "",
            d.symbol === "-" ? 3 : 1,
            d.gapMs / unit(d.wpm),
            1,
          ).slice(-200);
          streams.set(e.from, code);
          if (e.from !== context.user.id) {
            received = decode(code);
            q("rxCrypto").disabled = false;
          }
          q("rx").textContent = [...streams]
            .map(
              ([id, c]) =>
                id + " · " + c + (q("auto").checked ? " · " + decode(c) : ""),
            )
            .join("\n");
        }
      },
      tell,
    );
  });
  act("rxCrypto", () =>
    context.transfer("crypto", { text: received, source: "morse" }),
  );
  act("save", () =>
    context.save({
      text: q("text").value,
      code: q("code").value,
      speed: +q("speed").value,
      hz: hz(),
    }),
  );
  act("crypto", () =>
    context.transfer("crypto", {
      text: decode(q("code").value),
      source: "morse",
    }),
  );
  return () => {
    closed = true;
    release();
    link?.close();
    sound.close();
    receiveSound.close();
    window.removeEventListener("blur", release);
  };
}
