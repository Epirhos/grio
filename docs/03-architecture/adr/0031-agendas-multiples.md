# ADR 0031 — Plusieurs agendas, une couleur par agenda

- Statut : accepté — 20 déc. 2026 (J34)
- Backlog : T2

## Contexte

Un alternant suit l'école, l'entreprise et un club ; un lycéen n'a souvent qu'un emploi du temps. Grio importe déjà
plusieurs emplois du temps (fichier .ics, abonnements par lien, ADR 0013), mais rien ne dit d'où vient un créneau.

## Décision

1. **Agenda = source du créneau** (`sourceId`, déjà présent) : « Mes créneaux » (saisis dans Grio, non retirable), un agenda
   par abonnement ou fichier importé. Pas de nouveau champ ni de migration.
2. **Nom et couleur** par agenda (collection `agendas`, transférée entre appareils, validée à l'import) ; couleur proposée
   automatiquement, différente des autres, dans la palette des jetons.
3. **La couleur du cours prime** (repère « Maths = bleu ») ; un événement non rangé prend la couleur de son agenda ;
   un point discret indique l'agenda d'origine des créneaux importés, **en Large seulement** (le nom est dans l'infobulle).
4. **Rien tant qu'il n'y a qu'un agenda** : ni rangée « Agendas », ni point. Le lycéen ne voit pas la notion.
5. **Masquer un agenda n'agit que sur le Planning** (choix par appareil) ; Aujourd'hui et Prochain pas restent complets.
6. **Chevauchements** signalés entre agendas différents ou entre créneaux saisis à la main ; plus entre deux cours d'un même
   emploi du temps importé (groupes de TD parallèles). Toujours neutres.
7. **Retirer un agenda** (Réglages · Agendas) efface ses créneaux et son lien, avec « Annuler ».
8. Lien d'abonnement : déjà masqué (domaine + « ••• ») et transféré seulement en archive chiffrée (ADR 0013). Le panel
   demandait le trousseau du système : reporté, car le coffre local reste la seule source et le transfert par archive en dépend.

## Plus tard

Lien dans le trousseau du système, guide « copier son lien iCal Google/Outlook » (pas d'OAuth : serveur et secrets),
CalDAV en écriture, export iCal de Grio, agenda d'origine affiché dans Aujourd'hui.
