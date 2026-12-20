import { evaluate, scan, transition, plant, gates } from "./engine.js";
import { circuitDiagram } from "./diagram.js";
const samples = {
  Circuit: [
    { id: "A", type: "INPUT" },
    { id: "B", type: "INPUT" },
    { id: "CLK", type: "CLOCK" },
    { id: "S", type: "AND", in: ["A", "B"] },
    { id: "Voyant", type: "LED", in: ["S"] },
  ],
  Ladder: [
    {
      contacts: [{ name: "A" }, { name: "B", nc: true }],
      op: "TON",
      out: "Moteur",
      ms: 500,
    },
  ],
  Grafcet: [
    { from: ["Repos"], to: ["Marche"], when: "A" },
    { from: ["Marche"], to: ["Repos"], when: "B" },
  ],
};
export function mount(root, context) {
  const idlePlant = () => ({ speed: 0, level: 30, position: 0, count: 0 });
  let machine = idlePlant();
  let programs = { ...structuredClone(samples), ...context.project?.programs },
    mode = Object.hasOwn(samples, context.project?.mode)
      ? context.project.mode
      : "Circuit",
    tick = 0,
    memory = {},
    active = ["Repos"],
    timer,
    mission = false;
  root.innerHTML = `<section class="logic-work"><style>.logic-work button,.logic-work select{margin:.25rem;padding:.5em}.logic-work textarea{display:block;width:100%;box-sizing:border-box;min-height:180px;background:#1f201f;color:#ffd2a5;padding:12px;font:14px monospace}.logic-work pre{overflow:auto;max-height:200px;background:#27231f;color:#ffd19b;padding:12px}.logic-work label{margin-right:12px}.logic-work .lights{display:flex;gap:12px;flex-wrap:wrap;padding:16px;background:#282722}.logic-work .lights span{color:#aaa}.logic-work .lights .on{color:#ffb052}</style><h2>Banc d’automatisme</h2><label>Environnement <select></select></label><div class="diagram"></div><div class="builder"></div><label>Programme JSON<textarea spellcheck="false"></textarea></label><details><summary>Référence du programme</summary><p>Circuit • INPUT, CLOCK, AND, OR, NOT, NAND, NOR, XOR, XNOR, MUX, LED, D, RS (set/reset), JK (J/K/horloge), COUNTER (reset/horloge). Le champ in référence les identifiants en entrée. D échantillonne sur front montant.</p><p>Ladder • Chaque réseau évalue ses contacts en série. nc inverse un contact. COIL, SET, RESET, TON, TOF et CTU écrivent la variable out. Les temporisations ms suivent le temps simulé.</p><p>Grafcet • L’étape initiale est Repos. Chaque transition attend les étapes from et le signal when, puis active les étapes to simultanément.</p></details><p><label><input type="checkbox" name="A">Entrée A</label><label><input type="checkbox" name="B">Entrée B</label></p><div class="controls"></div><div class="lights"></div><fieldset><legend>Installation virtuelle</legend><label>Cuve <meter min="0" max="100" value="30"></meter></label><label>Convoyeur <progress max="100" value="0"></progress></label><output></output><p>Commandez Moteur, Pompe et Vanne. Les capteurs Haut, Bas et Colis sont disponibles au cycle suivant.</p></fieldset><pre aria-live="polite"></pre></section>`;
  const select = root.querySelector("select"),
    editor = root.querySelector("textarea"),
    out = root.querySelector("pre"),
    lights = root.querySelector(".lights");
  for (const name of Object.keys(samples)) select.add(new Option(name, name));
  select.value = mode;
  const inputs = () =>
    Object.fromEntries(
      [...root.querySelectorAll("input[type=checkbox]")].map((e) => [
        e.name,
        e.checked,
      ]),
    );
  function stop() {
    clearInterval(timer);
    timer = null;
  }
  function reset() {
    stop();
    machine = idlePlant();
    plantView();
    tick = 0;
    memory = {};
    active = ["Repos"];
    lights.replaceChildren();
    out.textContent = "Cycle réinitialisé";
  }
  function plantView() {
    root.querySelector("meter").value = machine.level;
    root.querySelector("progress").value = machine.position;
    root.querySelector("output").textContent =
      "Moteur " +
      Math.round(machine.speed * 100) +
      " % · " +
      machine.count +
      " colis sortis";
  }
  function builder() {
    const box = root.querySelector(".builder"),
      diagram = root.querySelector(".diagram");
    box.replaceChildren();
    diagram.replaceChildren();
    if (mode !== "Circuit") return;
    let nodes;
    try {
      nodes = parse();
      evaluate(nodes);
      circuitDiagram(
        diagram,
        nodes,
        (next) => {
          programs.Circuit = next;
          load();
        },
        out,
      );
    } catch {
      return;
    }
    const op = document.createElement("select");
    op.ariaLabel = "Composant";
    for (const name of [
      ...Object.keys(gates),
      "D",
      "RS",
      "JK",
      "COUNTER",
      "CLOCK",
      "INPUT",
    ])
      op.add(new Option(name, name));
    box.append(op);
    const ports = document.createElement("span");
    box.append(ports);
    function bind() {
      ports.replaceChildren();
      for (
        let j = 0;
        j <
        (gates[op.value]?.length ??
          { D: 2, RS: 2, JK: 3, COUNTER: 2 }[op.value] ??
          0);
        j++
      ) {
        const sel = document.createElement("select");
        sel.ariaLabel = "Entrée " + (j + 1);
        for (const n of nodes) sel.add(new Option(n.id, n.id));
        ports.append(sel);
      }
    }
    op.onchange = bind;
    bind();
    const id = document.createElement("input");
    id.placeholder = "Identifiant";
    id.maxLength = 24;
    id.ariaLabel = "Identifiant du composant";
    box.append(id);
    const add = document.createElement("button");
    add.textContent = "Câbler le composant";
    box.append(add);
    add.onclick = () => {
      if (!/^[A-Za-z][A-Za-z0-9_]{0,23}$/.test(id.value)) {
        out.textContent = "Identifiant requis (lettres et chiffres)";
        return;
      }
      const next = nodes.filter((n) => n.id !== id.value);
      next.push({
        id: id.value,
        type: op.value,
        in: Array.from(ports.children, (p) => p.value),
      });
      try {
        evaluate(next);
        programs.Circuit = next;
        load();
      } catch (e) {
        out.textContent = e.message;
      }
    };
  }
  function load() {
    reset();
    editor.value = JSON.stringify(programs[mode], null, 2);
    builder();
  }
  function parse() {
    if (editor.value.length > 24000) throw Error("Programme trop long");
    const p = JSON.parse(editor.value);
    if (!Array.isArray(p)) throw Error("Liste attendue");
    return p;
  }
  function step() {
    try {
      const p = parse(),
        i = {
          ...inputs(),
          Haut: machine.level >= 90,
          Bas: machine.level <= 10,
          Colis: machine.position >= 80,
        };
      let state;
      if (mode === "Circuit") {
        const r = evaluate(p, i, tick, memory);
        state = r.state;
        memory = r.next;
      } else if (mode === "Ladder") {
        memory = scan(p, i, memory);
        state = memory;
      } else {
        active = transition(active, p, i);
        state = Object.fromEntries(active.map((k) => [k, true]));
      }
      machine = plant(machine, state);
      plantView();
      tick++;
      lights.replaceChildren();
      for (const [k, v] of Object.entries(state)) {
        const l = document.createElement("span");
        l.className = v ? "on" : "";
        l.textContent = (v ? "● " : "○ ") + k;
        lights.append(l);
      }
      out.textContent = (
        "Cycle " +
        tick +
        "  " +
        JSON.stringify(state) +
        "\n" +
        out.textContent
      ).slice(0, 3000);
    } catch (e) {
      stop();
      out.textContent = e.message;
    }
  }
  select.onchange = () => {
    try {
      programs[mode] = parse();
      mode = select.value;
      mission = false;
      load();
    } catch (e) {
      select.value = mode;
      out.textContent = e.message;
    }
  };
  editor.oninput = () => {
    reset();
    builder();
  };
  function btn(label, fn) {
    const b = document.createElement("button");
    b.textContent = label;
    b.onclick = async () => {
      try {
        await fn();
      } catch (e) {
        out.textContent = e.message;
      }
    };
    root.querySelector(".controls").append(b);
  }
  btn("Un cycle", step);
  btn("Exécuter", () => {
    if (!timer) timer = setInterval(step, 100);
  });
  btn("Pause", stop);
  btn("Réinitialiser", reset);
  btn("Sauvegarder", async () => {
    programs[mode] = parse();
    await context.save({ programs: structuredClone(programs), mode });
    out.textContent = "Programme sauvegardé";
  });
  btn("Mission • voyant exclusif", () => {
    mode = select.value = "Circuit";
    programs.Circuit = structuredClone(samples.Circuit);
    load();
    mission = true;
    out.textContent =
      "Modifiez le circuit pour allumer Voyant lorsqu’une seule entrée est active.";
  });
  btn("Table de vérité", () => {
    if (mode !== "Circuit") throw Error("Disponible en mode Circuit");
    const p = parse();
    if (
      p.some(
        (n) =>
          ["CLOCK", "D", "RS", "JK", "COUNTER"].includes(n.type) &&
          p.some((c) => c.in?.includes(n.id)),
      )
    )
      throw Error("Circuit séquentiel");
    let ok = true;
    const rows = [];
    for (const A of [false, true])
      for (const B of [false, true]) {
        const v = evaluate(p, { A, B }).state.Voyant;
        rows.push([+A, +B, Number(v)].join("     "));
        ok &&= v === (A !== B);
      }
    out.textContent = "A     B     Voyant\n" + rows.join("\n");
    if (mission) {
      context.record("Logique combinatoire", ok, out.textContent);
      out.textContent += ok
        ? "\nMission réussie"
        : "\nComparez les quatre combinaisons.";
    }
  });
  load();
  return stop;
}
