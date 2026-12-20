# Spécifications de la station

Le hub donne accès aux cinq instruments, au carnet de projets, aux missions et à la communauté. Un invité conserve ses enregistrements dans le navigateur. Les comptes ont un espace serveur distinct. Les exemples livrés dans les instruments sont des expériences reproductibles.

| Domaine | Comportement livré |
|---|---|
| Morse | Manipulation chronométrée, encodage, décodage, écoute, exercices et salons avec fronts KEY interprétés par le serveur |
| Radio | VFO, mémoires, recherche de stations, filtres audio, balise et bruit simulés, PTT arbitré et pistes WebRTC |
| Crypto | Neuf procédés historiques avec paramètres connus, cinq encodages, empreintes SHA-256/512, AES-GCM, RSA-OAEP et signatures ECDSA |
| Réseau | Édition de topologie et terminal isolé, ARP/MAC simplifiés, IPv4, ICMP, VLAN, routes statiques, DHCP et DNS locaux |
| Logique | Circuit câblé, évaluation déterministe, mémoires, cycle Ladder, pas Grafcet, convoyeur et cuve |
| Apprentissage | Six missions de référence dont une interlaboratoires, édition et duplication de scénarios à objectifs prédéfinis, indices et bilan |
| Communauté | Présence, contacts, salons et messages directs, partage de copies, blocage et modération locale |
| PWA | Manifest, icônes locales, cache des instruments et rechargement hors connexion |

Le détail des approximations des moteurs et des travaux ouverts figure dans NETWORK_LOGIC.md, TRANSMISSION.md et PROGRESS.md.
