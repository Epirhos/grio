# ADR 0045 — Retours d'usage : planning, présence, navigateur, réglages (J48)

## Contexte
Deuxième série de retours d'usage, après un vrai jour d'utilisation (emploi du temps rempli, travail de 11 h à 15 h 30). Le panel (élèves, profs, parents, pédagogie, UI/UX, devs, sécurité, juriste, marketing, IA) a tranché chaque point.

## Décisions
1. **Tâche ou créneau** :
   - Un *créneau* est un moment fixe de l'agenda (cours, sport, travail). Une *tâche* est une chose à faire ou à rendre, sans heure, que Grio place dans les trous.
   - Dans la saisie rapide, ce que Grio a compris se corrige sur place (dates, heures, durée, « chaque semaine »).
2. **Présence** (`estPresence`, `Espace.presence`) :
   - Un cours, le travail ou un stage se vivent, ils ne se démarrent pas.
   - Pendant un tel créneau, l'accueil montre « En ce moment · Tu es en Travail », une barre d'avancement, et pas de bouton « Commencer ».
   - Le sport ou l'écriture gardent « C'est parti ».
   - Un créneau en cours compte même s'il a commencé la veille.
   - Grio devine la présence d'après le nom ; l'élève peut changer ce choix dans le menu de l'activité.
3. **Planning** :
   - La journée entière (0 h – 24 h) tient sans défiler ; « À planifier » se replie.
   - Navigation par semaine et par mois, saut à une date, Page préc. / suiv.
   - Aujourd'hui est teinté, avec une ligne « maintenant ».
   - Un créneau se modifie par double-clic, Entrée, clic droit ou « Modifier ».
   - Filtre par cours, activité ou sous-activité ; une activité inclut ses sous-activités (`vueEtendue`), vues personnalisées comprises.
4. **Notes** :
   - Pied fixe sur deux lignes : liens, puis date de création et suppression.
   - Listes à cocher (TipTap TaskList, en Markdown `- [ ]`).
   - « Récentes » dans la barre latérale (3 notes, Ctrl+Tab).
5. **Planche** :
   - Texte et post-it créés au lâcher du pointeur : plus aucun vol de focus, quel que soit le pointeur.
   - Une deuxième touche sur l'élément choisi l'ouvre en écriture.
   - Lasso : sélection multiple, déplacement et suppression groupés.
   - Lignes « [ ] » à cocher.
6. **Tâches** :
   - Clic droit ou appui long partout : ouvrir, marquer faite, placer, supprimer (avec Annuler).
   - Les tâches faites restent visibles.
   - « Quand je m'y mets » tient en une phrase à trous, sans fenêtre.
7. **Navigateur (Sources)** :
   - Onglets ; mode agrandi : le site au centre, la note en bande basse, discrète tant qu'on n'y écrit pas.
   - La vue web native ne peut pas être recouverte par du HTML. La note ne flotte donc pas au-dessus : elle est posée sous le site.
   - La page se met en pause sous l'impression et les menus.
   - « Ouvrir dans le navigateur » passe par le gestionnaire d'URL de Windows, plus par explorer.exe.
8. **Réglages** : deux colonnes et six rubriques, dont « Notifications ».
9. **CI** : suspendu (lancement à la main seulement), à la demande.

## Conséquences
- `Espace.presence` est facultatif : les coffres existants restent valides.
- Restent ouverts :
  - importer PDF, Word et Markdown dans une note (cadrage à faire) ;
  - une vue « Mois » du Planning ;
  - les notifications de début de créneau, à décider avec les parents et les profs (risque de surcharge).
