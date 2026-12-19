# ADR 0005 — Coffre local : un fichier Markdown par note, `grio.json` pour le reste

- Statut : accepté
- Date : 19 décembre 2026

## Contexte
Les notes de l'élève doivent lui appartenir : lisibles sans Grio, sauvegardables avec n'importe quel outil, jamais enfermées dans une base opaque. Le J1 stockait tout dans `localStorage`, ce qui ne survit pas à un nettoyage du navigateur intégré et n'est pas lisible par l'élève.

## Décision
- Dossier : `<données de l'app>/coffre/` (Windows : `%APPDATA%\app.grio\coffre`).
- `notes/<id>.md` : Markdown standard, avec un en-tête YAML minimal (`id`, `titre`, `espace`, `modifie`). Les valeurs sont écrites en JSON, si bien qu'un titre ne peut pas casser l'en-tête.
- `grio.json` : espaces, créneaux, tâches, vues, préférences.
- Quatre commandes Tauri **étroites** : `charger_coffre`, `enregistrer_etat`, `enregistrer_note`, `supprimer_note`.
  - Aucune commande ne reçoit de chemin.
  - Un identifiant de note n'accepte que `[A-Za-z0-9-]{1,64}`.
  - Les tailles sont plafonnées (20 Mo pour l'état, 5 Mo par note).
  - Chaque commande est accordée explicitement dans `capabilities/principale.json`.
- Écriture atomique : fichier `.tmp`, `sync`, puis renommage.
- Sauvegarde 400 ms après la dernière modification, et à la fermeture. Seules les notes modifiées sont réécrites.
- Si le coffre est illisible, Grio affiche une démonstration et **n'écrit rien**.
- Dans un navigateur (développement), les données restent dans `localStorage`, derrière la même API (`apps/grio/src/etat/stockage.ts`).
- L'éditeur TipTap lit et écrit le Markdown directement (`@tiptap/markdown`). Il est chargé seulement à l'ouverture d'une note.

## Conséquences
- Un fichier `.md` ajouté ou modifié à la main dans `notes/` est relu au démarrage (vérifié).
- Synchronisation et chiffrement (ADR à venir) se poseront sur ces fichiers.
- Pas de surveillance du dossier en direct : une modification externe est vue au prochain démarrage.
- Pas encore de choix du dossier par l'élève. Ce choix demandera le plugin `dialog` et une permission de portée limitée.

## Alternatives écartées
- **SQLite** : rapide, mais opaque pour l'élève et pour un outil de sauvegarde ou de versionnage.
- **Plugin `fs` avec portée** : générique. Une seule erreur de portée exposerait le disque, alors que quatre commandes étroites sont plus faciles à auditer.
