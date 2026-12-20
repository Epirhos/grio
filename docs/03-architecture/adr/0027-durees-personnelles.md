# ADR 0027 — Durées personnelles par type de tâche

- Statut : accepté — 20 déc. 2026 (J30)
- Backlog : P4

## Contexte

Les élèves sous-estiment leurs durées (biais de planification). Grio connaît la durée prévue et le temps réellement
passé (focus lié à la tâche) : il peut corriger, à condition de rester honnête et de laisser l'élève décider.

## Décision

1. **Type de tâche** déduit du titre par mots-clés (devoir, exposé, fiche/lecture, révision, projet/rapport, TP, autre),
   corrigeable sur la fiche (« Type · Auto »). Facteur **par cours + type**, repli sur le type seul.
2. **Facteur** = médiane de réel / prévu sur les 10 dernières mesures fiables, à partir de 3 ; borné ×0,5–×3.
   Mesure fiable : temps venu du focus ou indiqué par l'élève, ≥ 5 min et ≥ 20 % du prévu (sinon focus abandonné).
   Calculé à la volée (cœur pur), jamais stocké ; seuls les facteurs posés à la main le sont.
3. **Proposition, en clair** sur la fiche : « Tes devoirs de Maths prennent souvent 1 h 30 pour 1 h prévue »
   (« ×1,5, d'après 5 tâches » en second) et un bouton « Prévoir 1 h 30 ». Rien n'est changé en silence ; la tâche
   corrigée est marquée pour ne jamais être ajustée deux fois.
4. **Ajustement du planning désactivé par défaut** (Réglages · Mes durées), et seulement avec ≥ 5 tâches (ou un facteur
   posé à la main) : « ≈ 1 h 30 à planifier (1 h prévue × 1,5) ». L'estimation de l'élève reste toujours visible.
5. **Temps passé** : en cochant « fait » une tâche sans temps mesuré, un bandeau propose « 30 min · 1 h · 2 h · Passer »,
   facultatif, effacé seul au bout de 12 s.
6. Réglages : facteurs par type, forçables (×0,8 à ×2) ou « Calcul » ; « Effacer l'historique des durées ».
7. Formulations factuelles, jamais « tu sous-estimes ».

## Plus tard

Facteur selon le moment de la journée, estimation proposée par l'IA (MCP), bilan mensuel du calibrage.
