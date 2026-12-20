# ADR 0040 — « Chez moi » : une personnalisation qui se voit

- Statut : accepté — 20 déc. 2026 (J43)
- Complète : [ADR 0012](0012-apparence-identite-et-affichage.md). La règle ne change pas : on personnalise la surface,
  jamais la structure (logo, nom, police d'interface, navigation, sens des couleurs).

## Contexte

Retour de l'utilisateur : « l'identité de Grio est conservée, mais malgré la personnalisation je ne me sens pas chez
moi ». La trame n'apparaissait qu'en bande de 6 px ; l'encre ne touchait que les boutons.

Le panel (UI/UX en tête) a conclu : on se sent chez soi quand on a *fait soi-même* quelque chose qui *se voit* tout le
temps.

## Décision

1. **Couverture d'Aujourd'hui** :
   - la trame de l'élève en bandeau de 96 px (64 px au téléphone) ;
   - une étiquette « Bonjour, {prénom} » avec la date et la devise (police des notes, en italique) ;
   - le tampon dessiné ;
   - un crayon ouvre l'atelier sur la partie « Ma couverture ».
2. **Prénom, devise et tampon** :
   - facultatifs, nettoyés et bornés (40, 120 et 16 000 caractères) ;
   - effacés en vidant le champ ;
   - jamais transmis à un assistant IA, car aucun outil MCP ne lit l'apparence ;
   - le tampon n'est qu'un chemin SVG de commandes M/L/Q/Z et de nombres, validé par liste blanche : rien d'exécutable.
3. **Trame de chaque cours et activité** :
   - dérivée de la graine de l'élève et de l'id de l'espace (FNV-1a), dans la couleur de l'espace ;
   - affichée en couverture de la page de l'espace (72 px, 48 au téléphone) et en lisière des lignes et cartes du Classeur.
4. **Icône d'espace** :
   - 50 pictogrammes sobres, chacun avec un nom français ;
   - toujours *à côté* du nom, jamais à sa place ;
   - décorative pour les lecteurs d'écran, le bouton de choix annonçant l'icône courante.
5. **Présence de l'encre** :
   - trois niveaux, Sobre, Marquée (par défaut) et Vive, qui teintent la barre latérale, la sélection et les séparateurs
     (3, 7 et 12 % de l'encre) ;
   - test automatique : texte ≥ 7:1 et encre ≥ 4,5:1 sur chaque surface teintée, pour les 8 encres, les 3 teintes, en
     clair et en sombre.
6. **Trame** : une seconde couleur de fils (une autre encre) et une option « trame calme » (fils rapprochés du fond).
7. **Confort**, propre à chaque appareil :
   - taille du texte : par défaut, elle **suit le réglage de l'appareil** ; sinon de 90 à 125 % ;
   - densité aérée ou compacte (jetons d'espacement).
8. **Accueil à la carte** : les sections d'Aujourd'hui se masquent, se réordonnent et se renomment. La revue du dimanche
   reste en tête, car elle est liée au moment.
9. **Atelier « Chez moi »** :
   - un écran plein, avec un aperçu en direct d'une mini-app ;
   - cinq parties : couverture, trame, couleurs, confort, accueil ;
   - Réglages › Apparence y renvoie, et garde les ambiances prêtes ;
   - « Rétablir » ne touche ni au prénom, ni à la devise, ni au tampon, ni à l'accueil.
10. **Données** :
    - l'identité (avec prénom, devise, tampon et accueil) suit l'archive `.grio`, comme avant ;
    - l'affichage (taille, densité, thème, teinte) reste propre à l'appareil ;
    - la lecture est tolérante : toute valeur inconnue est ignorée.

## Écarté

- Photo de fond : renvoyée à plus tard (lisibilité, procrastination, poids).
- Sélecteur de couleur libre : les encres restent une liste fermée, pour tenir le contraste.

## Plus tard

Photo de fond avec voile, partage d'une ambiance par fichier, autocollants manuscrits, sons de focus.
