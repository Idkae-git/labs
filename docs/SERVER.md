# Serveur LABS

Node.js 24 et son module SQLite embarqué assurent le service HTTP, la persistance et les événements temps réel. Démarrer avec `node apps/server/index.js`. Les fichiers web proviennent de `apps/web` et les ressources des laboratoires de `packages`. Le serveur refuse les extensions non prévues et les chemins résolus hors des racines publiques.

## Exploitation

| Variable | Valeur locale | Rôle |
|---|---|---|
| HOST | 127.0.0.1 | Adresse d’écoute. Pour un conteneur, utiliser 0.0.0.0. |
| PORT | 3000 | Port HTTP interne |
| LABS_DB | data/labs.sqlite | Base sur volume persistant |
| NODE_ENV | development | production impose le cookie de session Secure |

Le schéma initial, version 2, se crée au démarrage. Déployer une seule instance et placer un proxy HTTPS en amont. Lui faire transmettre l’en-tête Host public, désactiver la mise en tampon pour /api/events et prévoir un délai de lecture supérieur à 20 secondes. Sur Render, utiliser un service Node 24, un disque persistant et LABS_DB pointant sur ce disque. Le serveur repose sur SQLite et stocke la présence, les abonnements SSE et les arbitrages PTT en mémoire. Un déploiement distribué demanderait un stockage relationnel partagé et un bus d’événements commun.

Pour effectuer une sauvegarde cohérente à chaud, lancer `node apps/server/admin.js backup copie.sqlite` avec un chemin de destination libre. Pour restaurer, arrêter toutes les instances, conserver l’ancienne base avec ses éventuels fichiers WAL et SHM dans un répertoire distinct, placer la copie à l’emplacement LABS_DB et redémarrer. Protéger les sauvegardes comme les données utilisateur.

## Contrat JSON

Les mutations utilisent Content-Type application/json. Le serveur retourne un objet error avec un code HTTP en cas de refus. Les sessions restent dans un cookie HttpOnly et SameSite=Strict. Les mots de passe utilisent scrypt avec un sel aléatoire individuel. Les corps de requête sont limités à 256 Kio.

| Ressource | Opération |
|---|---|
| /api/register, /api/login | POST username, password (8 à 256 caractères), réponse user |
| /api/logout | POST objet vide |
| /api/me | GET user, éventuellement null. PATCH username, callsign, avatar, bio, private, defaultRoom |
| /api/projects, /api/missions | GET items, POST lab, title, data, public |
| /api/projects/:id, /api/missions/:id | GET item, PUT remplacement versionné, DELETE par le propriétaire |
| /api/gallery | GET projets publics |
| /api/results | GET historique personnel, POST skill, success, detail |
| /api/messages | GET ?room=lobby, POST room, text. Messages directs sur dm-idMin-idMax |
| /api/friends | GET contacts, POST username, DELETE /api/friends/:id |
| /api/blocks | POST username, DELETE /api/blocks/:id |
| /api/online | GET présences visibles observées récemment |
| /api/reports | POST subject, text |
| /api/stations | GET fréquences radio actives |
| /api/events | GET ?room=nom, flux SSE authentifié |
| /api/event | POST room, type, data et to pour la signalisation ciblée |

Les contacts enregistrés sont personnels et unilatéraux. Un salon nommé ordinaire est public aux membres connectés. Les salons dm-idMin-idMax, morse-dm-idMin-idMax et radio-dm-idMin-idMax-kHz-mode contrôlent une liste privée de deux participants. Les fréquences privées sont exclues de la liste des stations. Les présences périment après 90 secondes d’inactivité. Les flux ouverts maintiennent la présence. La durée maximale d’une session est de sept jours.

JOIN et LEAVE annoncent les participants. KEY transmet les fronts de manipulation et SYMBOL classe la durée de l’appui, calculée côté serveur. Les débits autorisés sont de 5 à 80 WPM. PTT réserve la fréquence jusqu’au relâchement ou à la fermeture du flux. SIGNAL transporte SDP et ICE uniquement entre abonnés du même salon. Le serveur ne reçoit pas les flux audio. Le transport des événements est SSE et HTTP JSON.

Les résultats sauvegardés sont des observations provenant du moteur local. Le serveur ne les recalcule pas et ils ne constituent pas une preuve indépendante. Le serveur valide les règles de mission avec le moteur commun. Il conserve les révisions des missions dans mission_versions. Leur propriétaire peut consulter GET /api/missions/:id/versions. Les projets conservent uniquement leur état courant et un numéro de révision.

## Relais vocaux

Les clients authentifiés récupèrent GET /api/ice. Fournir à ICE_SERVERS_JSON un tableau JSON de configurations RTCIceServer (urls, username et credential pour TURN). Sans configuration, le navigateur utilise les candidats locaux disponibles. Pour communiquer entre réseaux distincts, déployer un serveur STUN/TURN joignable et configurer son adresse publique, ses transports UDP/TCP et sa plage de ports média. Utiliser uniquement des identifiants TURN destinés aux clients du service et les renouveler régulièrement. Le serveur ne doit pas recevoir le secret maître du fournisseur TURN dans cette variable.

## Modération locale

Une personne disposant d’un accès administrateur au disque peut consulter les signalements avec `node apps/server/admin.js reports`. Utiliser ensuite `inspect-message`, `inspect-project` ou `inspect-mission` avec l’identifiant du contenu. Les commandes `remove-message`, `unpublish-project` et `unpublish-mission` appliquent les décisions. `close-report ID` retire le signalement traité. Réserver ces commandes aux opérateurs autorisés. L’outil ne conserve pas de journal d’audit des décisions.

## Vérification

Exécuter `node --test apps/server/server.test.js`. Les scénarios ouvrent un serveur sur port local éphémère, utilisent deux comptes, inspectent l’isolation des projets et conversations et vérifient l’arbitrage PTT, les événements KEY et la révocation de session.


