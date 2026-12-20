import { el, field, button, api } from "/packages/shared/dom.js";
import {
  missions,
  validateMission,
  assess,
  progress,
} from "/packages/learning-engine/index.js";
import { guide } from "./guides.js";
import { missionEditor } from "./mission-editor.js";
import { account, community } from "./social.js";
const labs = {
  morse: ["Morse", "Signaux, cadence et transmission", "·−", "#efb75b"],
  radio: ["Radio", "Fréquences et téléphonie virtuelle", "∿", "#8dbdff"],
  crypto: ["Crypto", "Clés, transformations et empreintes", "⌘", "#c29bf5"],
  network: ["Network", "Topologies et circulation des paquets", "⌬", "#69d9c5"],
  logic: ["Logic", "Circuits numériques et automatismes", "⊻", "#ffab73"],
};
const host = document.querySelector("#app"),
  toast = document.querySelector("#toast");
let user = null,
  cleanup,
  staged = null,
  active = null,
  epoch = 0,
  timer;
function notify(msg) {
  toast.textContent = msg;
  clearTimeout(timer);
  timer = setTimeout(() => (toast.textContent = ""), 4500);
}
const localRead = (key) =>
  JSON.parse(localStorage.getItem("labs.guest." + key) || "[]");
const localWrite = (key, val) =>
  localStorage.setItem("labs.guest." + key, JSON.stringify(val.slice(0, 200)));
async function items(key) {
  return user ? (await api(key)).items : localRead(key);
}
async function store(key, entry) {
  if (user) return api(key, "POST", entry);
  localWrite(key, [
    { ...entry, id: crypto.randomUUID(), created: Date.now() },
    ...localRead(key),
  ]);
}
async function refreshUser() {
  user = (await api("me")).user;
  active = null;
  staged = null;
  await render();
}
function transfer(lab, data) {
  if (!Object.hasOwn(labs, lab)) throw Error("Destination inconnue");
  staged = { lab, data: structuredClone(data) };
  if (location.hash === "#" + lab) render();
  else location.hash = lab;
}
function draw(canvas) {
  const g = canvas.getContext("2d");
  const w = 1200,
    h = 360;
  canvas.width = w;
  canvas.height = h;
  g.strokeStyle = "#314030";
  for (let i = 0; i < w; i += 36) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i, h);
    g.stroke();
  }
  for (let j = 0; j < h; j += 36) {
    g.beginPath();
    g.moveTo(0, j);
    g.lineTo(w, j);
    g.stroke();
  }
  for (let j = 0; j < 52; j++) {
    g.strokeStyle =
      "hsla(" +
      (79 + j / 4) +
      " 65% " +
      (53 + j / 4) +
      "% / " +
      (0.24 + j / 95) +
      ")";
    g.beginPath();
    for (let x = 390; x < w + 10; x += 3) {
      let t = (x - 390) / 820,
        y =
          72 +
          j * 4 +
          Math.sin(11 * t + j * 0.047) * 84 * Math.sin(Math.PI * t) +
          Math.cos(t * 18 + j * 0.08) * 35 * Math.sin(t * Math.PI);
      if (x === 390) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  }
}
const heading = (label, title, sub) =>
  el(
    "div",
    { class: "labhead" },
    el("span", { class: "kicker" }, label),
    el("h1", {}, title),
    el("p", {}, sub),
  );
const link = (text, id) => el("a", { href: "#" + id, class: "cta" }, text);
function labLinks() {
  return Object.entries(labs).map(([id, [name, desc, icon, color]]) => {
    const a = el(
      "a",
      { class: "lablink", href: "#" + id },
      el("i", {}, icon),
      el("div", {}, el("b", {}, name + " Lab"), el("small", {}, desc)),
      el("em", {}, "↗"),
    );
    a.style.setProperty("--accent", color);
    return a;
  });
}
async function hub(root) {
  const canvas = el("canvas"),
    list = el("div");
  root.append(
    el(
      "div",
      { class: "hero" },
      canvas,
      el("span", { class: "kicker" }, "LABS / STATION EXPÉRIMENTALE"),
      el("h1", {}, "Laboratoires", el("br"), "connectés."),
      el("p", {}, "Explore. Experiment. Understand."),
    ),
    el(
      "div",
      { class: "hubgrid" },
      el("section", {}, el("h2", {}, "Ateliers"), ...labLinks()),
      el(
        "aside",
        {},
        el("h2", {}, "Carnet de station"),
        list,
        el("h3", {}, "Mission interlaboratoires"),
        el(
          "p",
          {},
          "Décoder une transmission Morse et retrouver le message avec une clé César.",
        ),
        link("Ouvrir les missions", "missions"),
      ),
    ),
  );
  draw(canvas);
  const [p, r] = await Promise.all([items("projects"), items("results")]);
  list.append(
    el(
      "p",
      {},
      p.length + " projets sauvegardés · " + r.length + " tentatives",
    ),
    ...r
      .slice(0, 3)
      .map((x) =>
        el(
          "div",
          { class: "listitem" },
          x.skill + " · " + (x.success ? "réussie" : "à reprendre"),
        ),
      ),
    link("Consulter le carnet", "projects"),
  );
  if (user) {
    const [online, contacts] = await Promise.all([api("online"), api("friends")]);
    const ids = new Set(contacts.items.map(contact => contact.id));
    const names = online.items.filter(station => ids.has(station.id)).map(station => station.username);
    list.append(el("h3", {}, "Contacts en ligne"), el("p", {}, names.join(", ") || "Aucun contact connecté."), link("Voir les stations", "community"));
  }
}
async function projects(root) {
  root.append(
    heading(
      "Station / Carnet",
      "Carnet de station",
      "Projets et compétences exercées.",
    ),
  );
  const [ps, rs] = await Promise.all([items("projects"), items("results")]);
  root.append(el("h2", {}, "Projets"));
  if (!ps.length) root.append("Vos sauvegardes apparaîtront ici.");
  for (const p of ps)
    root.append(
      el(
        "div",
        { class: "row" },
        el("b", {}, p.title),
        button("Ouvrir", () => transfer(p.lab, p.data)),
        button("Supprimer", async () => {
          if (!confirm("Supprimer ce projet ?")) return;
          if (user) await api("projects/" + p.id, "DELETE");
          else
            localWrite(
              "projects",
              localRead("projects").filter((x) => x.id !== p.id),
            );
          render();
        }),
      ),
    );
  root.append(el("h2", {}, "Compétences"));
  for (const s of progress(rs))
    root.append(
      el(
        "p",
        {},
        s.skill +
          " · " +
          s.count +
          " tentative(s) · dernier essai " +
          (s.last ? "réussi" : "à reprendre"),
      ),
    );
  root.append(el("h2", {}, "Historique"));
  for (const r of rs)
    root.append(
      el(
        "div",
        { class: "listitem" },
        el("b", {}, r.skill),
        el("p", {}, r.detail),
      ),
    );
}
async function missionPage(root) {
  root.append(
    heading(
      "Station / Apprentissage",
      "Missions",
      "Chaque tentative est évaluée depuis un instrument du laboratoire.",
    ),
  );
  const [saved, projects] = await Promise.all([
    items("missions"),
    items("projects"),
  ]);
  const start = (m) => {
    active = m;
    transfer(m.lab, m.initial ?? null);
  };
  const editor = missionEditor({
    projects,
    user,
    test: start,
    save: async (id, m, published) => {
      const entry = { lab: m.lab, title: m.title, data: m, public: published };
      if (!id) await store("missions", entry);
      else if (user) await api("missions/" + id, "PUT", entry);
      else
        localWrite(
          "missions",
          saved.map((s) => (s.id === id ? { ...s, ...entry } : s)),
        );
      await render();
    },
  });
  for (const row of [...missions.map((data) => ({ data })), ...saved]) {
    let m;
    try {
      m = validateMission(row.data);
    } catch {
      continue;
    }
    const hint = el("p");
    let i = 0;
    root.append(
      el(
        "article",
        { class: "listitem" },
        el("small", { class: "meta" }, labs[m.lab][0] + " / " + m.difficulty),
        el("h3", {}, m.title),
        el("p", {}, m.description),
        button("Commencer", () => start(m)),
        button(
          "Indice",
          () =>
            (hint.textContent =
              m.hints[Math.min(i++, m.hints.length - 1)] ?? "Aucun indice."),
        ),
        button("Dupliquer", () => editor.edit(m)),
        row.id && (!user || row.owner === user.id)
          ? button("Modifier", () => editor.edit(m, row))
          : null,
        hint,
      ),
    );
  }
  root.append(editor.view);
}
async function workspace(root, id) {
  const [name, desc, , color] = labs[id];
  document.documentElement.style.setProperty("--tone", color);
  const data = staged?.lab === id ? staged.data : null;
  staged = null;
  const content = el("div");
  root.append(heading("Station / Laboratoire", name + " Lab", desc));
  if (active)
    root.append(
      el(
        "details",
        { open: true },
        el("summary", {}, "Mission · " + active.title),
        el("p", {}, active.description),
        button("Réinitialiser la mission", () =>
          transfer(active.lab, active.initial ?? null),
        ),
        button("Quitter la mission", () => {
          active = null;
          render();
        }),
      ),
    );
  root.append(
    guide(
      id,
      (m) => {
        active = m;
        transfer(m.lab, m.initial ?? null);
      },
      missions,
    ),
    content,
  );
  const ctx = {
    user,
    project: data,
    transfer,
    notify,
    async save(data) {
      const title = prompt("Nom du projet", name + " · expérience");
      if (!title?.trim()) throw Error("Sauvegarde annulée");
      await store("projects", { lab: id, title: title.trim(), data });
      notify("Projet sauvegardé.");
    },
    async record(skill, success, detail) {
      const verdict = active && assess(active, skill, success);
      await store("results", {
        skill,
        success,
        detail:
          (verdict ? active.title + " · " + verdict + " · " : "") + detail,
      });
      notify(verdict ? "Mission " + verdict : "Tentative enregistrée.");
    },
  };
  const module = await import("/packages/" + id + "-engine/index.js");
  if (root.isConnected) cleanup = module.mount(content, ctx);
}
function reference(root) {
  const search = el("input", { placeholder: "Chercher un concept" }),
    results = el("div");
  function update() {
    results.replaceChildren(
      ...missions
        .filter((m) =>
          (m.skill + m.description)
            .toLowerCase()
            .includes(search.value.toLowerCase()),
        )
        .map((m) =>
          el(
            "article",
            { class: "listitem" },
            el("h3", {}, m.skill),
            el("p", {}, m.description),
            link("Ouvrir le laboratoire", m.lab),
          ),
        ),
    );
  }
  search.oninput = update;
  root.append(
    heading(
      "Station / Référence",
      "Référence",
      "Consultez les procédures et retrouvez leur instrument.",
    ),
    field("Recherche", search),
    results,
  );
  update();
}
async function render() {
  const current = ++epoch;
  if (typeof cleanup === "function") cleanup();
  cleanup = null;
  const root = el("div");
  host.replaceChildren(root);
  document.documentElement.style.setProperty("--tone", "#c9f687");
  const route = location.hash.slice(1) || "hub";
  document.querySelector(".account").textContent = user
    ? user.username + " ↗"
    : "Mon espace ↗";
  window.scrollTo(0, 0);
  try {
    if (Object.hasOwn(labs, route)) await workspace(root, route);
    else if (route === "projects") await projects(root);
    else if (route === "missions") await missionPage(root);
    else if (route === "account" || route === "community") {
      const dispose = await (route === "account" ? account : community)(root, {
        user,
        refreshUser,
        transfer,
        notify,
      });
      if (current === epoch) cleanup = dispose;
      else if (typeof dispose === "function") dispose();
    } else if (route === "reference") reference(root);
    else await hub(root);
  } catch (e) {
    if (current === epoch) root.append(el("p", { role: "alert" }, e.message));
  }
}
window.addEventListener("hashchange", render);
window.addEventListener("unhandledrejection", (e) =>
  notify(e.reason?.message ?? "Opération interrompue."),
);
try {
  user = (await api("me")).user;
} catch {}
await render();
if ("serviceWorker" in navigator)
  navigator.serviceWorker.register("/sw.js").catch((e) => notify(e.message));
