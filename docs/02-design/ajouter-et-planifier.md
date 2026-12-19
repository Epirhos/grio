# Ajouter et planifier une tâche ou une activité

Principe : **un seul geste pour ajouter, deux façons de planifier, l'élève valide toujours.**

## 1. Ajouter (partout, en une ligne)

- **Où** : bouton « Ajouter » en haut de la barre latérale, `Ctrl N` (`Cmd N`), ou le « + » au centre des onglets sur téléphone.
- **Comment** : on écrit comme on parle. Grio montre ce qu'il a compris sous forme de puces modifiables, puis `Entrée` valide.

| Exemple | Grio comprend |
| --- | --- |
| `Rendre CER cyber jeudi 18h 2h` | Tâche · Cybersécurité · pour jeudi 18:00 · ≈ 2 h |
| `Exercices maths demain 45 min` | Tâche · Mathématiques · pour demain · ≈ 45 min |
| `Basket mardi 19h-20h30 chaque semaine` | Créneau · Basket · mardi 19:00 – 20:30 · répété jusqu'à la fin du semestre (vacances sautées) |
| `Acheter un stylet` | Tâche sans date |

Règle prévisible : **une plage horaire ou une répétition = un créneau ; le reste = une tâche.** Les puces *Tâche / Créneau* et *Espace* se corrigent d'un geste. « Écrire une note plutôt » ouvre une note.

Code : `analyserSaisie` (`packages/core/src/saisie.ts`), écran `SaisieRapide`.

## 2. Planifier une tâche

La tâche arrive dans **À planifier**, en haut du Planning, avec son échéance et le temps encore à placer (« 2 h 30 à planifier »).

1. **Placer pour moi** : Grio propose des séances dans le temps libre avant l'échéance, en pointillés dans la grille. *Valider* ou *Annuler*.
   - jamais par-dessus un cours ou une activité ;
   - une séance par jour au plus pour une même tâche (espacer, pas de marathon la veille) ;
   - 30 à 90 min, entre 8:00 et 21:00 ;
   - s'il n'y a pas assez de temps, Grio le dit : « Il manque 1 h 30 : libère un créneau ou repousse l'échéance ».
2. **À la main** : toucher la tâche, puis une heure dans la grille (souris, doigt ou stylet). Grio y place une séance arrondie à la demi-heure.

Une séance placée est un créneau lié à la tâche (`tacheId`) : elle devient le **Prochain pas** d'Aujourd'hui, avec l'échéance rappelée. Cocher la tâche la termine.

Code : `placerTache` (`packages/core/src/placement.ts`), bac « À planifier » dans `Planning.tsx`.

## 3. Une activité

Une activité (sport, écriture, tournage…) est un **créneau** dans un espace d'Activités : même saisie, même Planning, bloc à contour. Pour la rendre régulière : « chaque semaine » dans la saisie, ou *Répéter* dans le Planning.

## À venir
- Glisser-déposer une tâche sur la grille (ordinateur, stylet) et entourer plusieurs créneaux au stylet.
- Préférences de journée (pas avant 10:00 le week-end, pas après 20:00).
- Durée réelle mesurée par les séances, pour corriger les estimations (planificateur honnête).
