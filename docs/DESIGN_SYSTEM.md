# Design system

Le hub associe un fond graphite, des libellés de station en monospace et une onde tracée localement sur canvas. Le titre principal et la liste des instruments organisent l’entrée. Le carnet occupe une colonne latérale au format bureau. Sous 720 pixels, les colonnes s’empilent et la navigation occupe sa propre ligne.

Chaque atelier utilise une couleur d’accent définie dans le registre du hub. Ambre pour Morse, bleu pour Radio, violet pour Crypto, turquoise pour Network et orange pour Logic. Les états sont également exprimés par du texte. Les plans de travail diffèrent selon leur usage, avec console audio, formulaires de transformation, carte de réseau et diagramme logique.

Les images, icônes et tracés du projet sont produits localement. Les composants communs de création DOM sont dans packages/shared/dom.js. Les styles partagés résident dans apps/web/style.css. Les sélecteurs d’instrument sont limités à leurs vues.
