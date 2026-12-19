# Grio — Modèle de données

Idée centrale du dossier : **tout s'accroche à la notion**. Une note l'explique, une tâche la fait travailler, un créneau place les deux dans le temps.

Les types TypeScript correspondants sont dans `packages/core/src/model.ts`.

## Entités

```
Cursus ─┬─< UE ─┬─< Sequence (prosit, TD, chapitre) ─┬─< Seance
        │       │                                     │
        │       └─< Notion >───────────────┬──────────┘
        │                                  │
Note >──┴── liée à 0..n Notion ────────────┤
Tache >──── liée à 0..n Notion, 0..1 Sequence, sous-tâches, dépendances
Creneau ─── lié à 0..1 Seance | Tache | Revision
Terme (lexique) ── défini dans 1 Note, affiché partout
Carte (mémoire) ── issue d'une Note, évalue 1 Notion
Revision ── résultat d'une Carte à une date → alimente Notion.maitrise
```

| Entité | Champs clés | Remarques |
| --- | --- | --- |
| `Cursus` | id, nom, ecole, annee | Importable via un **pack de cursus** (V2) |
| `UE` | id, cursusId, nom, couleur | Unité d'enseignement / matière |
| `Sequence` | id, ueId, type (`prosit`, `td`, `chapitre`, `workshop`), titre, dates | Structure CESI : prosit aller/retour, CER… |
| `Seance` | id, sequenceId, debut, fin, lieu | Générée depuis l'emploi du temps importé |
| `Notion` | id, ueId, titre, maitrise (0–1), derniereRevision | Le pivot |
| `Note` | id, chemin, titre, notionIds, seanceId?, creeLe, origine (`eleve`/`ia`) | Contenu = fichier Markdown |
| `Tache` | id, titre, parentId?, dependances, echeance?, dureeEstimee, dureeReelle, etat, notionIds, assignees | Sous-tâches multi-niveaux |
| `Creneau` | id, debut, fin, type (`cours`,`travail`,`revision`,`perso`,`entreprise`), source, refId? | Vu dans l'agenda |
| `SourceAgenda` | id, type (`ical`, `fichier`, `manuel`), url?, couleur | Jamais de mot de passe stocké |
| `Terme` | id, mot, definition, noteSourceId | Lexique vivant |
| `Carte` | id, notionId, noteId, recto, verso, sm (état répétition) | Répétition espacée (algorithme FSRS) |
| `Revision` | id, carteId, date, note (1–4) | Historique |
| `ParkingIdee` | id, texte, creeLe, sessionFocusId | Mode focus |
| `AccesIA` | id, assistant, outil, portee, date, annulable | Journal MCP |

## Calcul de la maîtrise

`maitrise(notion)` = moyenne pondérée de la **rétention estimée** (FSRS) de ses cartes, à la date du jour.
- ≥ 0,8 → acquis · 0,5–0,8 → fragile · < 0,5 ou jamais révisée → neuf.
- Outil **personnel** : jamais exporté vers un établissement (rester hors du « haut risque » AI Act).

## Choix d'algorithme : FSRS plutôt que SM-2

FSRS (Free Spaced Repetition Scheduler, utilisé par Anki depuis 2023) modélise directement la probabilité de rappel, ce qui donne à la fois la date de révision **et** la jauge de maîtrise. SM-2 ne fournit qu'un intervalle.

## Ajout du 19/12/2026 : espaces, publications, semaines types

| Entité | Champs clés | Rôle |
| --- | --- | --- |
| `Espace` | id, nom, type (`matiere` ou `activite` ; les anciens genres sont migrés en `activite`), couleur (12 teintes des tokens), icone, ueId?, objectif? (`seances` ou `minutes` par semaine), archive? | Regroupe notes, tâches et créneaux d'un domaine : matière ou activité |
| `Publication` | id, espaceId, titre, plateforme, format?, etat (`idee`→`publie`), datePrevue?, noteId? | Calendrier de contenu d'un compte |
| `Vue` | id, nom, espaceIds[], inclureSansEspace? | Filtre nommé du Planning créé par l'élève ; regroupe des espaces, ne contient rien (ADR 0004) |
| `ModeleSemaine` | id, nom, elements[jour, debut, fin, titre, type, espaceId?] | Semaine type réappliquable |
| `Creneau` (ajouts) | espaceId?, serieId?, type `activite` | Rattachement à un espace ; série issue d'une répétition |
| `Tache` (ajout) | espaceId? | Tâche d'une activité |

Logique pure : `packages/core/src/planning.ts` (`repeterCreneaux`, `lundiDe`, `conflits`, `versModele`, `appliquerModele`, `equilibre`).

## Stockage (J2)

Voir [ADR 0005](adr/0005-coffre-local-fichiers.md) : chaque note est `coffre/notes/<id>.md` (Markdown et en-tête `id`, `titre`, `espace`, `modifie`) ; tout le reste (espaces, créneaux, tâches, vues) est dans `coffre/grio.json`.
