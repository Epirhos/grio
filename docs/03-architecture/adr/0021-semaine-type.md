# ADR 0021 — Semaine type (A/B)

- Statut : accepté — 20 déc. 2026 (J24)
- Backlog : R3

## Contexte

Beaucoup d'élèves ont une semaine qui se répète, parfois en alternance A/B. Recopier ses séances
(sport, révisions, travail) chaque semaine est la tâche la plus pénible du Planning.

## Décision

1. **Enregistrer** (Planning → « Semaine type ») la semaine affichée, ou la sélection : seulement les créneaux
   **faits main** hors séances de tâches. Les cours importés de l'école arrivent déjà par leur lien : les copier
   créerait des doublons. Nom proposé « Semaine A », puis B… 8 modèles au plus, aucun modèle fourni.
   Sans créneau fait main, le bouton est désactivé et l'explication est donnée.
2. **Appliquer** à partir du lundi affiché : par défaut **1 semaine**. Options repliées : 1 à 16 semaines,
   « une semaine sur deux » ; « Alterner avec … » proposé seulement si un second modèle existe. Vacances sautées.
   Aperçu en une phrase neutre : « 12 créneaux · 2 déjà présents, ignorés · 1 chevauchement ».
   Une seule action dans l'historique du Planning : « Annuler » retire tout.
3. **Pas de doublon** : un créneau de même titre, espace et instants de début et de fin n'est pas recréé
   (les instants sont calculés depuis l'heure murale avec le décalage du jour : sûrs aux changements d'heure).
4. **Pas de lien vivant** : renommer, mettre à jour ou supprimer un modèle ne touche aucun créneau posé
   (dit dans le message de suppression, annulable).
5. Le **dernier modèle appliqué** et son lundi sont retenus : la revue du dimanche propose
   « Appliquer « Semaine B » » pour la semaine suivante.
6. Les modèles sont une collection transférée avec l'archive (`modeles`), validée à l'import
   (heures, types, 200 créneaux, titres ≤ 300 caractères). Absente d'une ancienne archive = aucune.

## Conséquences

- Logique pure : `appliquerSemainesTypes`, `modeleSuivant`, `modeleValide` (cœur).
- Plus tard : lien vivant modèle ↔ créneaux à venir, cycles de plus de deux semaines, proposition par l'IA (MCP).
