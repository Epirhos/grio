# ADR 0030 — Sites en pause pendant un focus

- Statut : accepté — 20 déc. 2026 (J33)
- Backlog : S4

## Contexte

Pendant un bloc de focus, un clic dans Sources peut mener à YouTube et faire perdre la séance. Le backlog demande
une « liste personnelle, contournable, seulement dans Grio ». Décision passée : aucun blocage d'applications,
aucune série à entretenir, pas de surveillance.

## Décision

1. **Liste personnelle, vide par défaut** (Réglages · « Sites en pause pendant un focus ») ; suggestions non cochées,
   ajout en un tap ; domaine normalisé (`domaineDe`, cœur pur), sous-domaines inclus, 50 au plus. Gardée sur l'appareil.
2. **Seulement dans Sources de Grio**, écrit en clair dans le réglage : rien sur le navigateur du système ni ailleurs.
3. **Rust décide** : au début du focus, l'appli lui passe la liste et la durée restante (`sources_pause`, revalidée) ;
   chaque navigation — redirections comprises — et chaque nouvelle fenêtre est comparée à l'hôte normalisé (minuscules,
   punycode, sans `www.`). Fin ou arrêt du focus : tout est levé (et la pause expire seule à l'heure prévue).
4. **Bandeau calme**, « en pause », jamais « bloqué », sans rouge : « youtube.com est en pause jusqu'à 10 h 25, le temps
   de ton focus. » · « Mettre de côté » (l'adresse rejoint les idées mises de côté du focus) · « Ouvrir quand même (5 min) ».
5. **Contourner = un clic**, sans délai ni question ; exception de 5 minutes par domaine, **en mémoire seulement** ;
   aucune statistique, aucun historique. L'IA (MCP) ne lit ni ne modifie la liste.
6. Le focus laisse désormais la colonne Sources visible à côté de lui (la vue native ne passait pas sous le voile).

## Plus tard

Sources sur Android, listes par matière, import/export de la liste.
