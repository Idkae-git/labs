# LABS

**Explore. Experiment. Understand.**

Station web francophone pour expérimenter avec le Morse, la radio virtuelle, la cryptographie à clé connue, les réseaux et l’automatisme. Les ateliers individuels sont accessibles sans compte. Une session donne accès aux projets synchronisés, aux conversations, à la galerie et aux transmissions entre stations.

## Démarrage local

Installer Node.js 24.18 ou ultérieur. Depuis la racine du projet, exécuter les commandes suivantes.

```powershell
npm.cmd ci
npm.cmd start
```

Ouvrir http://127.0.0.1:3000. Sur macOS ou Linux, utiliser npm à la place de npm.cmd. Le serveur crée sa base SQLite dans data/. Le mode développement avec redémarrage automatique utilise npm run dev.

Pour une première expérience, ouvrir Missions, démarrer **Relais Morse → César**, encoder le message dans Morse, le transférer à Crypto puis le déchiffrer avec le décalage 3. Le carnet conserve le bilan.

## Vérification et distribution

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd run test:e2e
node packages/radio-engine/live-check.mjs
```

Les tests Playwright utilisent le Chrome Windows installé, le navigateur indiqué par CHROME_PATH ou Chromium installé avec npx playwright install chromium. Le test voix ouvre deux navigateurs avec des microphones synthétiques.

La distribution se lance avec `node dist/apps/server/index.js`. Son serveur ne requiert aucune dépendance npm en production. Placer LABS_DB sur un disque persistant. Un hébergement distant doit fournir HTTPS et conserver une seule instance du serveur pour les salons en mémoire. Pour un hébergeur tel que Render, construire le Dockerfile, monter le disque sur /app/data et configurer ICE_SERVERS_JSON pour les appels à travers des réseaux différents. Le serveur accepte PORT fourni par l’hébergeur. La recette de déploiement distant reste à valider sur une instance réelle.

## Documentation

- [Spécifications et couverture](docs/SPECIFICATIONS.md)
- [Architecture et données](docs/ARCHITECTURE.md)
- [Design system](docs/DESIGN_SYSTEM.md)
- [Critères de recette](docs/ACCEPTANCE_CRITERIA.md)
- [Avancement et travaux ouverts](docs/PROGRESS.md)
- [Comptes, sauvegardes et exploitation](docs/SERVER.md)
- [Morse et radio](docs/TRANSMISSION.md)
- [Réseaux et automatismes](docs/NETWORK_LOGIC.md)
