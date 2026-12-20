import { missions, validateMission } from "/packages/learning-engine/index.js";
import { el, field, button } from "/packages/shared/dom.js";
export function missionEditor({ projects, user, save, test }) {
  const title = el("input", { maxLength: 100 }),
    description = el("textarea", { maxLength: 1000 }),
    goal = el("select"),
    initial = el("select"),
    level = el("select"),
    hints = el("textarea"),
    publish = el("input", { type: "checkbox", disabled: !user }),
    status = el("output");
  let id = null,
    original;
  missions.forEach((m, i) =>
    goal.append(el("option", { value: String(i) }, m.skill)),
  );
  for (const value of ["Découverte", "Intermédiaire", "Avancé"])
    level.append(el("option", { value }, value));
  function presets() {
    initial.replaceChildren(
      el("option", { value: "" }, "État prévu par le scénario"),
    );
    for (const p of projects.filter((p) => p.lab === missions[+goal.value].lab))
      initial.append(el("option", { value: String(p.id) }, p.title));
  }
  goal.onchange = () => {
    original = null;
    presets();
  };
  presets();
  function read() {
    const m = missions[+goal.value];
    return validateMission({
      ...m,
      title: title.value.trim(),
      description: description.value.trim(),
      difficulty: level.value,
      hints: hints.value
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      initial:
        projects.find((p) => String(p.id) === initial.value)?.data ??
        original ??
        m.initial,
    });
  }
  const view = el(
    "details",
    {},
    el("summary", {}, "Éditeur de missions"),
    field("Titre", title),
    field("Scénario", description),
    field("Objectif mesurable", goal),
    field("Difficulté", level),
    field("Projet initial", initial),
    field("Indices · un par ligne", hints),
    field("Publier dans les missions communautaires", publish),
    button("Tester le scénario", () => {
      try {
        test(read());
      } catch (e) {
        status.textContent = e.message;
      }
    }),
    button("Enregistrer", async () => {
      try {
        await save(id, read(), publish.checked);
      } catch (e) {
        status.textContent = e.message;
      }
    }),
    status,
  );
  return {
    view,
    edit(m, source) {
      id = source?.id ?? null;
      original = m.initial;
      title.value = m.title;
      description.value = m.description;
      level.value = m.difficulty;
      goal.value = String(missions.findIndex((x) => x.skill === m.skill));
      hints.value = m.hints.join("\n");
      publish.checked = Boolean(source?.public);
      presets();
      view.open = true;
      view.scrollIntoView();
      title.focus();
    },
  };
}
