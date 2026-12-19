# Grio — Connecteur MCP

Référence : section « Le connecteur MCP » du dossier source. Implémentation : `packages/mcp-server` (J10). Décision : [ADR 0008](adr/0008-assistant-ia-mcp-lecture.md).

## Principes

- **Sans état** (spécification révisée de juillet 2026) : chaque appel porte son contexte ; aucune session côté serveur.
- **Même code** pour le mode local (desktop, transport stdio ou HTTP sur `127.0.0.1`) et le mode distant (HTTP + OAuth 2.1, V2).
- **Lecture au MVP, écriture sous validation en V2.**

## Outils

| Outil | Entrée | Sortie | Permission | Version |
| --- | --- | --- | --- | --- |
| `chercher_notes` | requete, ue?, depuis?, jusqua? | extraits + ids | Lecture | MVP |
| `lire_note` | id | Markdown + liens | Lecture | MVP |
| `emploi_du_temps` | debut, fin | créneaux + temps libre | Lecture | MVP |
| `lister_taches` | etat?, echeanceAvant? | arbre de tâches | Lecture | MVP |
| `lister_cours` | — | cours partagés | Lecture | MVP |
| `revisions_du_jour` | — | questions dues, sans réponses | Lecture | MVP |
| `reveler_reponse` | carteId | réponse (après tentative) | Lecture | MVP |
| `etat_maitrise` | ue? | notions + jauge | Lecture | V2 |
| `creer_tache` | titre, echeance?, sousTaches? | proposition | Écriture validée | V2 |
| `ajouter_a_note` | noteId, markdown | proposition (bloc marqué « IA ») | Écriture validée | V2 |
| `proposer_planning` | periode, objectifs | proposition, **jamais appliquée seule** | Proposition | V2 |
| `creer_quiz` | noteIds | proposition | Écriture validée | V2 |
| `enregistrer_revision` | carteId, note | proposition | Écriture validée | V2 |

Toute écriture produit une **proposition** stockée dans une file d'attente ; l'élève valide dans Grio.

## Prompts MCP fournis

- « Prépare ma semaine »
- « Interroge-moi sur le prosit en cours »
- « Fais le point avant l'examen de vendredi »

## Garde-fous

- Portées par UE ; notes marquées `privee: true` jamais exposées.
- Journal d'accès (`AccesIA`) visible et annulable.
- **Mode examen** : coupe tout l'accès IA.
- Contenus d'un tiers (note partagée, pack) encadrés `<<contenu tiers>>` dans les réponses d'outil ; aucun outil n'envoie de données vers l'extérieur.
