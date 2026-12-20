# ADR 0022 — Modifier une occurrence ou les suivantes

- Statut : accepté — 20 déc. 2026 (J25)
- Backlog : R4

## Contexte

Les séries naissent de « Répéter ». Un cours qui change d'heure en cours d'année, un entraînement déplacé :
l'élève doit pouvoir changer une seule fois ou toutes les suivantes, sans être interrompu à chaque geste.

## Décision

1. **Pas de question avant le geste** (contrairement au dialogue modal des agendas courants). Glisser, redimensionner,
   décaler au clavier ou supprimer s'applique d'abord à **cette fois seulement** (défaut sûr, message « cette fois seulement »).
2. Le message de retour propose alors **« Aussi les suivantes (n) »** ou **« Supprimer aussi les suivantes (n) »**.
   Voie durable en plus du message : bouton « Aux suivantes (n) » dans la barre de sélection, raccourci **Alt S**,
   tant que rien d'autre n'a été fait. Le message reste jusqu'à ce qu'on le ferme (`aria-live`).
3. Étendre = même décalage de jours et d'**heure murale** (sûr aux changements d'heure), même durée, même titre ;
   les occurrences passées ne bougent pas ; l'occurrence changée et les suivantes forment une **nouvelle série** (scission).
   Une action d'historique de plus : Ctrl Z annule toute l'extension.
4. Pas de « toute la série, passées comprises » : le passé est le passé réel.
5. Les chevauchements créés sont comptés en ton neutre dans le message.
6. Un créneau de série porte une petite icône de répétition (info-bulle « série, chaque mardi »).

## Conséquences

- Logique pure : `suivantesDeSerie`, `etendreAuxSuivantes` (cœur, testée sur le passage à l'heure d'été).
- Plus tard : fiche de série (modifier toutes les occurrences, date de fin), lien avec les semaines types.
