# État de livraison · 20 décembre 2026

## Audit et intégration

Au démarrage, le dossier LABS était vide et ne contenait aucun dépôt Git. Les recherches ciblées dans les documents locaux, les dépôts GitHub connectés et Google Drive n’ont pas identifié les sources de l’Atelier Morse. Aucune migration de ses données ni comparaison de non-régression n’a pu être exécutée. Le manipulateur livré est une implémentation nouvelle.

## Réalisé et vérifié

- Un serveur Node unique et une base SQLite persistante desservent cinq laboratoires indépendants. Les comptes, projets, salons, messages et résultats empruntent la même API.
- Les instruments Morse et radio ont échangé entre deux processus Chrome. Le test utilise des microphones synthétiques et un réseau local.
- Crypto applique les opérations historiques à paramètres connus et les primitives modernes de Web Crypto. Le relais Morse → César a été réalisé de bout en bout dans le navigateur.
- Network calcule les chemins et simule les services dans la topologie. Logic exécute les cycles et relie des sorties aux capteurs virtuels.
- Les missions disposent d’un moteur commun, de trois niveaux, d’indices et d’un carnet. L’éditeur utilise les objectifs connus, avec un projet initial optionnel, un essai, la duplication, la modification et la publication.
- La PWA précache les instruments publics. Le test hors connexion recharge l’application et exécute un chiffrement local.

## Vérifications de livraison

29 tests moteur et serveur réussis. Six parcours Playwright réussis, répartis entre ordinateur et écran mobile. Contrôle voix/Morse à deux navigateurs réussi. Inspection visuelle du hub sur les deux formats. Lint, vérification TypeScript et compilation réussis. Le tableau de recette décrit la portée de chaque vérification.

## Limites et reprise

1. Obtenir les sources, le schéma de données et un jeu de référence de l’Atelier Morse historique pour tester import et compatibilité.
2. La recherche indépendante de clés et les défis de cassage de chiffrement sont exclus. Les historiques pédagogiques et les clés manipulées dans Crypto ne constituent pas une messagerie privée de bout en bout.
3. Network conserve des modèles simplifiés. Le filtrage ACL, NAT, TCP/UDP, les trunks, STP, OSPF et IPv6 restent ouverts. Logic n’inclut pas encore tout le catalogue de composants ou d’installations industrielles. Voir NETWORK_LOGIC.md.
4. Les missions communautaires réemploient des objectifs moteur prédéfinis. La progression ne gère pas encore un graphe de prérequis, et les résultats calculés dans le navigateur ne font pas l’objet d’une revalidation serveur. La collaboration synchronisée sur un même circuit ou une même topologie et les objectifs collectifs radio restent ouverts.
5. Les contacts sont unilatéraux. Les salons privés sont limités à deux participants. La modération utilise une commande d’administration locale. L’historique Morse détaillé reste temporaire.
6. La distribution utilise SQLite et des modules web natifs. Le passage à PostgreSQL, une exploitation multi-instance et la traduction anglaise complète restent ouverts. Les identifiants TURN et l’hébergement distant devront être fournis par l’exploitant. Aucun déploiement externe effectué.

Pour reprendre, commencer par README.md et ACCEPTANCE_CRITERIA.md. Le serveur, les données et le parcours de vérification de chaque moteur sont documentés dans les fiches spécialisées.

Le Blueprint render.yaml décrit un service Docker LABS indépendant, avec un disque persistant de 1 Go pour SQLite. Sa création demande un dépôt accessible à Render et l’accord du propriétaire pour le coût. La mise en ligne reste en attente.
