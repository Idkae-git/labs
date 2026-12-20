# Développer LABS

Lire README.md, docs/PROGRESS.md et la fiche du laboratoire concerné avant de modifier un moteur. Les modules dans packages séparent les fonctions déterministes et le montage de la vue. Libérer les pistes, flux et minuteries lors de la sortie d’un atelier.

Le moteur de missions a pour source index.ts. npm run build génère son module navigateur et la distribution dist/. En cas de nouvelle ressource hors ligne, mettre à jour apps/web/sw.js. Conserver les données de compte derrière les contrôles du serveur. L’API et les conversations sont exclues du cache PWA.

Utiliser une base temporaire pour les tests. Exécuter lint, typecheck, test, build et test:e2e. Le contrôle WebRTC multi-navigateur a sa propre commande dans docs/TRANSMISSION.md. Actualiser le suivi et les limites observées après chaque évolution.
