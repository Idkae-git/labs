export const missions = [
    {
        lab: "crypto",
        title: "Vérifier une empreinte",
        difficulty: "Découverte",
        skill: "Intégrité SHA-256",
        description: "Calculez l’empreinte SHA-256 du texte abc pour vérifier le vecteur de référence.",
        initial: { text: "abc", method: "SHA-256" },
        hints: ["Respectez les minuscules.", "Utilisez Calculer l’empreinte."],
    },
    {
        lab: "radio",
        title: "Retrouver la balise",
        difficulty: "Découverte",
        skill: "Radio · accord du VFO",
        description: "Accordez le récepteur sur la balise et ouvrez le squelch. Validez la réception dans la console.",
        hints: [
            "Réglez le VFO autour de 145 MHz.",
            "La balise émet sur 145,500 MHz.",
        ],
    },
    {
        lab: "morse",
        title: "Prendre la lettre à l’écoute",
        difficulty: "Découverte",
        skill: "Morse · écoute",
        description: "Lancez un exercice d’écoute puis identifiez la lettre entendue.",
        hints: [
            "Comparez les durées des impulsions.",
            "Écoutez la lettre depuis l’alphabet.",
        ],
    },
    {
        lab: "network",
        title: "Rétablir la liaison VLAN",
        difficulty: "Intermédiaire",
        skill: "Isolation VLAN",
        description: "Dans le laboratoire, lancez la mission VLAN et rétablissez la communication entre les deux hôtes.",
        hints: [
            "Comparez les VLAN des ports.",
            "Vérifiez la liaison après la configuration.",
        ],
    },
    {
        lab: "logic",
        title: "Deux commandes, un voyant",
        difficulty: "Intermédiaire",
        skill: "Logique combinatoire",
        description: "Lancez la mission logique. Le voyant doit être actif quand exactement une entrée est active.",
        hints: ["Construisez les quatre combinaisons.", "Essayez une porte XOR."],
    },
    {
        lab: "morse",
        title: "Relais Morse → César",
        difficulty: "Avancé",
        skill: "Relais Morse → César",
        description: "Traduisez VLJQDO en Morse, décodez les impulsions et transférez le résultat dans Crypto. Déchiffrez avec César et le décalage 3.",
        initial: { text: "VLJQDO" },
        hints: [
            "Envoyez le contenu décodé depuis Morse.",
            "Le message final est SIGNAL.",
        ],
    },
];
export function validateMission(m) {
    if (!m ||
        typeof m.title !== "string" ||
        !m.title.trim() ||
        m.title.length > 100 ||
        typeof m.description !== "string" ||
        m.description.length > 1000 ||
        !missions.some((x) => x.skill === m.skill && x.lab === m.lab) ||
        !["Découverte", "Intermédiaire", "Avancé"].includes(m.difficulty) ||
        !Array.isArray(m.hints) ||
        m.hints.some((x) => typeof x !== "string" || x.length > 300) ||
        m.hints.length > 5)
        throw Error("Mission invalide.");
    return m;
}
export function assess(m, skill, success) {
    return m.skill === skill ? (success ? "réussie" : "à reprendre") : null;
}
export function progress(rows) {
    return [...new Set(rows.map((r) => r.skill))].map((skill) => ({
        skill,
        count: rows.filter((r) => r.skill === skill).length,
        last: rows.find((r) => r.skill === skill).success,
    }));
}
