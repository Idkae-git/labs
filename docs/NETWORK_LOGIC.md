# Network Lab et Logic Lab

Les deux laboratoires fonctionnent dans le navigateur. Les moteurs JavaScript sont indépendants du DOM. Chaque vue expose mount(root, context) et utilise les services de sauvegarde et de progression du hub.

## Network Lab

Le canevas permet de déplacer un équipement, de sélectionner deux stations à relier, de dupliquer ou supprimer une station, de détacher ses liens et de revenir sur une modification. Le format JSON conserve les coordonnées, les équipements, les liaisons et les configurations. Les imports sont limités à 100 Ko, 80 équipements et 320 liens.

La console utilise un interpréteur local à liste fermée. Une recherche en largeur trouve les chemins dont les interfaces sont actives dans le VLAN de la source. Un poste ou un serveur ne relaie pas une trame. Les switches et points Wi-Fi font office de pont. Le trajet entre deux sous-réseaux directement connectés demande un Routeur ou Switch L3 avec deux interfaces, les passerelles aller et retour et des préfixes compatibles. La mission VLAN part d’un serveur affecté au mauvais VLAN. Le bilan vérifie le passage par le switch et l’identité du serveur.

Pour tester le routage, créez un routeur entre deux postes. Sur la première interface, saisissez `ip address 10.1.0.1/24`. Saisissez ensuite `secondary 10.2.0.1/24 2`. Adressez les postes en 10.1.0.2/24 et 10.2.0.2/24, attribuez le VLAN 2 au second et configurez leurs passerelles avec `gateway 10.1.0.1` et `gateway 10.2.0.1`.

Les réponses ICMP et traceroute sont calculées sur le graphe. Un ping réussi peuple les observations ARP et MAC locales. Ce modèle omet l’inondation des trames, les délais de convergence, les trunks, TCP, UDP, NAT, ACL, STP, OSPF et IPv6. Le pare-feu figure dans l’inventaire sans moteur de filtrage. L’animation suit le trajet calculé. Le terminal prend également en charge les routes statiques multi-saut, les plages DHCP et les noms DNS servis par un équipement joignable. La multi-sélection et le zoom restent à développer.

## Logic Lab

Le banc propose un éditeur déclaratif JSON pour trois langages. En mode circuit, le constructeur permet également de choisir un composant, de câbler ses entrées par identifiant et de l’ajouter ou de le remplacer. Les valeurs sont calculées dans un ordre déterministe avec détection des boucles combinatoires. Les bascules D et JK échantillonnent les fronts montants. RS accorde la priorité au reset. Le compteur modulo 256 prend un reset et une horloge. Les sorties mémorisées sont observables au cycle suivant. La mission du voyant évalue les quatre combinaisons des entrées A et B.

En Ladder, les réseaux sont parcourus dans l’ordre du programme. Les contacts NO et NC conditionnent les bobines ordinaires, SET, RESET, TON, TOF et CTU. Le temps simulé augmente de 100 ms par cycle. En Grafcet, chaque transition teste les étapes de départ et sa réceptivité sur le même état. Les transitions franchies retirent leurs étapes de départ puis réunissent leurs destinations. Plusieurs départs et destinations permettent les convergences et divergences ET. Deux alternatives simultanément vraies sont franchies ensemble.

Le banc industriel applique les sorties Moteur, Pompe et Vanne au convoyeur et à la cuve. La vitesse augmente et diminue progressivement. Le niveau évolue selon les actionneurs actifs. Le programme peut utiliser les capteurs Haut, Bas et Colis au cycle suivant. Le produit est destiné à la simulation locale.

Les chronogrammes graphiques, les afficheurs sept segments, les registres dédiés, le démultiplexeur, les comparateurs Ladder, les feux et le tri de colis restent à développer. La table de vérité de la vue concerne les entrées A et B et la sortie Voyant.

## Vérification

Depuis la racine, exécuter `node --test packages/logic-engine/engine.test.js packages/network-engine/engine.test.js`. Les cas couvrent notamment les tables XOR, la mémoire séquentielle, le compteur, TON, les transitions simultanées, le convoyeur, le niveau, la validation de topologie, l’isolation VLAN, les pannes de lien, les observations ARP/MAC et le trajet routé aller-retour.

Le diagramme permet de déplacer les composants et de raccorder les entrées aux sorties.
