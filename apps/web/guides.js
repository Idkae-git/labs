import { el, button } from "/packages/shared/dom.js";
const guides = {
  morse: [
    "Durée d’un point",
    "Entrez SOS puis utilisez Encoder et Écouter. Doublez les mots par minute et réécoutez la même séquence.",
    "La durée d’un point est de 1 200 / WPM millisecondes. Le rapport entre point et trait reste de un à trois.",
  ],
  radio: [
    "Accord et squelch",
    "Activez la balise, modifiez le VFO puis relevez le seuil de squelch. Observez le niveau affiché et écoutez le signal.",
    "Le VFO déplace la fréquence d’écoute. Le squelch coupe les signaux dont le niveau tombe sous le seuil.",
  ],
  crypto: [
    "Empreinte d’un texte",
    "Sélectionnez SHA-256, calculez l’empreinte de abc puis celle de Abc. Comparez les sorties.",
    "Une différence d’octets en entrée modifie l’empreinte. Chaque sortie SHA-256 occupe 32 octets.",
  ],
  network: [
    "Trajet d’une trame",
    "Sélectionnez PC-1, lancez ping 192.168.1.3, puis désactivez le switch avec shutdown. Répétez le ping.",
    "Le trajet dépend de la configuration et de l’état des interfaces. Rétablissez le switch avec no shutdown.",
  ],
  logic: [
    "Observer une porte",
    "Dans le circuit initial, activez A puis B et avancez d’un cycle. Comparez le voyant aux états de la table de vérité.",
    "La porte AND exige que ses deux entrées soient actives. Modifiez la porte puis répétez les quatre combinaisons.",
  ],
};
export function guide(id, start, missions) {
  const [title, action, explanation] = guides[id];
  return el(
    "div",
    { class: "labguide" },
    el(
      "details",
      {},
      el("summary", {}, "Découverte · " + title),
      el("p", {}, action),
      el("p", {}, explanation),
    ),
    el(
      "details",
      {},
      el("summary", {}, "Missions de cet atelier"),
      ...missions
        .filter((m) => m.lab === id)
        .map((m) => button(m.title, () => start(m))),
    ),
    el(
      "details",
      {},
      el("summary", {}, "Collaboration"),
      el(
        "p",
        {},
        "Sauvegardez votre expérience puis partagez-la dans la galerie. Les salons permettent de comparer vos résultats.",
      ),
      el("a", { href: "#community", class: "cta" }, "Rejoindre la communauté"),
    ),
  );
}
