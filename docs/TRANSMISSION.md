# Morse Lab et Radio Lab

## Origine et architecture

Le répertoire LABS était vide à l’audit. Aucun fichier dont le nom contient « morse » n’a été trouvé sous OneDrive/Documents lors de la recherche ciblée. Le manipulateur est une nouvelle implémentation. La compatibilité avec les données et le protocole exacts de l’ancien atelier reste à vérifier quand ses sources seront disponibles.

Chaque laboratoire exporte un moteur sans DOM dans engine.js et une interface dans index.js. Le partage entre laboratoires passe par le contexte du hub. Les projets Morse contiennent texte, code, vitesse et tonalité. Les projets radio contiennent VFO, mode, réglages et mémoires.

## Expérimenter

En Morse, le point dure une unité, le trait trois. Les pauses entre éléments, lettres et mots durent une, trois et sept unités. La durée d’une unité vaut 1 200 / WPM millisecondes. Le décodeur interprète une séquence de points et traits séparés par des espaces et des barres obliques. Les caractères inconnus au décodage sont signalés par « � ».

La pioche répond à une pression tactile, à la souris ou à la barre d’espace sur le manipulateur. Les palettes émettent des signes à durée calibrée. Les exercices d’écoute et d’émission proposent des groupes d’une, trois ou cinq lettres. La correction d’émission utilise les appuis mesurés. Le bilan indique le taux de séquences correctes et la cadence approximative des appuis. Le mode privé nécessite l’identifiant du correspondant. L’historique affiché est limité à la session et aux 200 derniers signes par émetteur. Le transfert vers Crypto utilise le contenu décodé du signal ou celui du dernier correspondant.

En radio, le VFO règle l’accord au kHz. Le niveau d’une balise décroît de cinq points par kHz d’écart. Le squelch commande la restitution locale. L’analyse fréquentielle est calculée sur le signal audio synthétisé, bruit compris. Trois exercices valident l’accord, la recherche d’une fréquence et une veille avec rejet sélectif. En voix, FM et AM appliquent des bandes passantes différentes. USB et LSB atténuent respectivement le grave et l’aigu. Ces traitements illustrent des différences acoustiques sans reproduire une chaîne de modulation RF. Le bruit, le spectre et le squelch de la balise représentent une simulation locale. Le bouton CW ouvre le manipulateur sur un salon Morse lié à la fréquence.

## Essai à deux stations

1. Créer deux comptes dans deux profils de navigateur et rejoindre la même fréquence et le même mode. Pour un échange privé, chaque station indique l’identifiant de l’autre avant l’accord.
2. Autoriser le microphone et maintenir le PTT. Le serveur arbitre les conflits. Le client ouvre un flux WebRTC par correspondant. Relâcher le PTT ferme les pistes et les connexions média.
3. En Morse, rejoindre le même salon et actionner la pioche. Le serveur interprète KEY à partir de ses horodatages. Chaque client reconstruit les caractères par émetteur et sonorise les symboles reçus. Une latence irrégulière peut modifier le décodage.
4. Le navigateur doit accéder au microphone via localhost ou HTTPS. Le serveur transmet la configuration ICE aux seuls utilisateurs connectés via GET /api/ice. Fournir ICE_SERVERS_JSON sous forme de tableau RTCIceServer sur le serveur. Pour des réseaux cloisonnés, fournir aussi un relais TURN accessible avec des identifiants adaptés. Aucun accès à un relais public n’est requis pour la simulation locale.

Les événements utilisent SSE en réception et JSON sur HTTP en émission. Les nouvelles connexions se négocient sur pression PTT. EventSource tente automatiquement une reconnexion après coupure. Après une coupure pendant une émission, relâcher puis reprendre le PTT. Le serveur et le navigateur ne réalisent aucun enregistrement vocal.

## Vérification

Depuis la racine, exécuter :

    node --test packages/morse-engine/engine.test.js packages/radio-engine/engine.test.js
    node packages/radio-engine/live-check.mjs

Le deuxième test démarre un serveur SQLite en mémoire et deux profils Chrome temporaires avec microphone synthétique. Il vérifie la lecture d’une piste WebRTC, sa fermeture après émission puis la réception d’un E Morse. Définir CHROME_PATH si Chrome n’est pas à son emplacement Windows standard. Les essais locaux ne couvrent pas les NAT de réseaux distants, le relais TURN, le comportement audio de chaque navigateur mobile, la compatibilité avec l’ancien atelier ni les conditions de trafic à grande échelle.

Les exercices radio restent individuels. Les utilisateurs peuvent communiquer pendant ces exercices mais la validation d’un objectif collectif et la retransmission d’un historique après reconnexion restent à développer.
