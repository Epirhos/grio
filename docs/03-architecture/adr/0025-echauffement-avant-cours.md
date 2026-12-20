# ADR 0025 — Échauffement de 3 questions avant un cours

- Statut : accepté — 20 déc. 2026 (J28)
- Backlog : P5

## Contexte

Se rappeler une réponse avant le cours réactive la séance précédente (effet de test, même sans note) et prépare
l'encodage de la nouvelle (effet de pré-question). Il faut que ce soit court, sans enjeu, et jamais une interro.

## Décision

1. **Quand** : un créneau de type « cours » rattaché à un cours commence dans ≤ 15 min (aligné sur le rappel « cours »
   déjà existant) ou a commencé depuis ≤ 5 min. Chevauchement : le créneau qui commence le plus tôt, une seule carte.
2. **Où** : carte « Échauffement · Maths · 3 questions, 2 minutes, rien n'est noté » sur Aujourd'hui ; « Passer » en un tap.
   La notification reste celle des rappels : « Maths dans 15 min · n questions de la dernière fois, de mémoire ? »,
   **jamais le texte d'une question** (écran verrouillé).
3. **Quelles questions** (`questionsEchauffement`, cœur pur, testé) : cartes du cours, d'abord celles des notes touchées
   ces 7 derniers jours, puis les plus fragiles (rappel FSRS prédit le plus bas). Trois au plus.
4. **Non noté** : ni « je savais », ni effet sur FSRS, ni journal, ni statistique, ni historique. La réponse griffonnée
   (clavier, ou stylet via l'écriture manuscrite du système) reste en mémoire et disparaît à la fermeture.
5. **Cours sans carte** : 3 amorces fixes (dernière séance, ce que je me demande, un mot clé attendu). Seules les réponses
   écrites vont dans la note de cours, sous « Avant le cours » ; rien écrit → aucun titre vide.
6. **Fin** : « Prêt pour le cours » → « Ouvrir une note de cours » (rattachée au cours et au créneau), l'action principale de Grio.
7. Réglage : un interrupteur, actif par défaut.

## Plus tard

Pré-questions proposées par l'IA (MCP, validées par l'élève) ; « Reviens sur tes 3 questions » après le cours.
