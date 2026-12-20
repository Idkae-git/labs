# Architecture

Le serveur HTTP Node sert la coque web dans apps/web et les moteurs dans packages. La navigation charge le module ES de chaque atelier à la demande. Le contexte commun fournit les opérations de sauvegarde, d’évaluation et de transfert. Les vues retournent une fonction de nettoyage lorsqu’elles possèdent des ressources actives.

SQLite embarqué fournit une installation autonome et une base transactionnelle. Le serveur initialise le schéma et conserve les versions des missions. Une instance unique maintient les abonnements SSE et les réservations PTT. La voix circule entre navigateurs via WebRTC. Le service worker limite son cache aux ressources de l’application. Les modules ES natifs remplacent le couple React/Vite pour ce premier déploiement. La vérification TypeScript stricte couvre les contrats et le moteur de missions. Les autres moteurs sont en JavaScript.

Les projets invités et les tentatives sont sérialisés dans localStorage avec une limite de 200 entrées par collection. Les projets connectés, messages et résultats sont reliés au compte par l’API. Un transfert entre ateliers transporte une copie en mémoire. L’import de la galerie ouvre une copie indépendante.

Le service de compilation prépare dist/, compile le moteur de missions et calcule une version du cache à partir des ressources. Les modules peuvent être étendus sans importer la vue d’un autre laboratoire. Les chaînes françaises de l’interface restent à extraire dans un catalogue pour une traduction complète.
