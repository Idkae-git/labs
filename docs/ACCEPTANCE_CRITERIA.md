# Recette

| Critère | Contrôle exécutable et portée |
|---|---|
| Installation, construction, qualité | npm ci, npm run lint, npm run typecheck et npm run build. Le contrôle strict porte sur les sources TypeScript. |
| Compte et isolation | apps/server/server.test.js vérifie deux sessions, les autorisations, les origines, la persistance, la visibilité, les limites de débit et les révisions. e2e/social.spec.js exerce inscription, galerie, message et déconnexion par les formulaires. |
| Morse | Tests d’alphabet, de temporisation et d’interprétation des appuis. live-check.mjs vérifie la réception sur une deuxième station. La comparaison avec l’application historique requiert ses sources. |
| Radio | VFO et seuil de réception testés. Deux processus Chrome vérifient la lecture distante de la voix synthétique et la libération du PTT. Le relais entre deux réseaux physiques reste à essayer avec TURN. |
| Crypto | Vecteurs historiques et SHA-256, conversions UTF-8, aller-retour AES-GCM et RSA-OAEP, vérification de signature positive et négative. |
| Réseau | Trajet commuté, panne et restauration, VLAN, ARP/MAC, routes aller-retour sur plusieurs sauts et services DHCP/DNS. |
| Logique | Portes, cycles rejetés, bascule D, compteur, temporisation TON, Grafcet synchronisé et réaction du convoyeur et de la cuve. |
| Missions et carnet | Tests du moteur déclaratif et parcours Morse → César par les contrôles de la page, avec sauvegarde invitée et rechargement. |
| PWA et écrans | Tests Chromium en 1440 × 900 et 390 × 844. Les cinq laboratoires s’ouvrent et la page Crypto reste utilisable après coupure réseau. Manifest et icônes inclus. L’installation via les menus natifs des différents systèmes reste à vérifier. |

Les essais ne couvrent pas les déploiements distants, une charge importante, les lecteurs d’écran ou tous les moteurs de navigateur. Les limites fonctionnelles détaillées figurent dans PROGRESS.md.
