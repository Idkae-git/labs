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

La distribution locale démarre avec `node dist/apps/server/index.js`.

Sur Render, choisir New → Web Service, le dépôt Idkae-git/labs, la branche main, Docker et le type Free. Laisser le répertoire racine vide. Le Dockerfile démarre le serveur sur le port fourni par Render. Le service utilise le stockage temporaire pour SQLite. Les comptes et projets synchronisés sont perdus à la mise en veille, au redémarrage ou au redéploiement. Les projets invités restent dans le navigateur utilisé. Le Blueprint du dépôt sélectionne aussi le plan gratuit.

## Documentation

- [Spécifications et couverture](docs/SPECIFICATIONS.md)
- [Architecture et données](docs/ARCHITECTURE.md)
- [Design system](docs/DESIGN_SYSTEM.md)
- [Critères de recette](docs/ACCEPTANCE_CRITERIA.md)
- [Avancement et travaux ouverts](docs/PROGRESS.md)
- [Comptes, sauvegardes et exploitation](docs/SERVER.md)
- [Morse et radio](docs/TRANSMISSION.md)
- [Réseaux et automatismes](docs/NETWORK_LOGIC.md)
