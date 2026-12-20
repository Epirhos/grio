# ADR 0020 — Revue de la semaine

- Statut : accepté — 20 déc. 2026 (J23)
- Backlog : C3 (et une première forme de C4, « si… alors »)

## Contexte

Planifier ne suffit pas : ce qui fait progresser, c'est de regarder sa semaine, replacer ce qui a glissé
et préparer la suivante. Le moment est sensible (dimanche soir, lycéens anxieux) : le bilan doit être honnête
sans culpabiliser.

## Décision

1. **Déclenchement** : par défaut le dimanche à 17 h (jour et heure réglables). Une carte calme apparaît en tête
   d'Aujourd'hui pendant 60 h (« Quelques minutes… »), avec « Pas cette semaine ». Pas de notification. Toujours
   accessible depuis le Planning (bouton « Revue », pour la semaine affichée).
2. **Trois sections, dans cet ordre**, chacune utilisable seule :
   - **Fait cette semaine** : tâches terminées (date `faiteLe`, posée en cochant), cartes révisées, notes écrites,
     objectifs des espaces mesurés sur les créneaux **réellement passés**. Jauge neutre « 2 sur 3 ». Aucun score,
     aucune série, aucune tendance.
   - **À replacer** (jamais « en retard » ni rouge) : tâches ouvertes échues, ou dues sous 7 jours sans assez de temps
     prévu à venir. Ordre d'échéance, 5 lignes puis « Voir tout ». Par ligne : « Placer pour moi » (ouvre les
     propositions du Planning), « Déplacer l'échéance », « Laisser tomber ». Chaque geste s'annule.
   - **La semaine suivante** : charge prévue par jour, échéances, chevauchements signalés en ton neutre,
     « Copier cette semaine vers la suivante » : seulement les créneaux faits main hors séances de tâches, sans doublon
     (idempotent), annulable d'un coup. Si presque rien n'est planifié : « Préparer ta semaine ».
3. **« Si… alors »** facultatif sur la tâche clé de la semaine suivante (`Tache.siAlors`, une ligne, 160 caractères).
4. **Réflexion** facultative : note **privée** (jamais lue par l'assistant IA) dans un espace « Revues » créé à la demande.
5. **« Terminer la revue »** clôt la semaine (réglages de l'appareil, `grio.revue`) : la carte disparaît.
6. Compact : une section par écran (1 / 3, Suivant). Un seul dialogue à la fois : les propositions automatiques attendent.
7. Logique pure dans le cœur (`semaineARevoir`, `bilanSemaine`), fuseau fourni par l'appelant.

## Conséquences

- Rien n'est partagé ni envoyé : pas de rapport aux parents.
- Plus tard : tendance sur 4 semaines (option, désactivée), une suggestion d'action par l'IA, rappel facultatif
  compté dans le budget de 2 notifications par jour, revue mensuelle, « Appliquer la semaine type » (avec R3).
