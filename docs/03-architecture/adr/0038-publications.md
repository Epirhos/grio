# ADR 0038 — Publications : calendrier de contenu d'une activité, un rang par compte

- Statut : accepté — 20 déc. 2026 (J41)

## Contexte

Backlog A3 : « Je planifie les publications de mes comptes » (idée → publié, un rang par compte). Décision antérieure :
ce vocabulaire n'apparaît que pour qui en a besoin, et Grio ne se connecte à aucun réseau social.

## Décision

1. **Activation par activité** : « ··· › Suivre des publications ». Sans elle, aucun mot « publication » n'apparaît.
   « Ne plus suivre » masque tout **sans rien effacer** ; réactiver retrouve les publications.
2. **Quatre étapes** : Idée, En préparation, Prête, Publiée. On peut en sauter. Passer en « Publiée » date la publication ;
   revenir en arrière retire la date.
3. **Un rang par compte** (texte libre : « YouTube », « Insta asso ») : grille compte × étape sur ordinateur, avec
   glisser-déposer ; liste groupée par compte puis par étape sur téléphone. Partout, « › » fait passer à l'étape suivante
   (bouton nommé pour les lecteurs d'écran) et la fiche se manie au clavier.
4. **Fiche** : titre, étape, compte, type facultatif (image, vidéo, texte, podcast, article), date prévue facultative,
   lien une fois publiée, brouillon (une note de l'activité créée d'un geste).
5. **Lien inerte** : seulement `https://` ou `http://`, 500 caractères au plus, gardé en texte, jamais ouvert ni
   prévisualisé automatiquement (pas de requête vers le réseau social, pas de traçage).
6. **Planning** : repère en haut du jour (contour de la couleur de l'activité, plein si publiée), pas un créneau : il ne
   prend pas de temps libre. Filtré par les vues comme le reste. Trois au plus par jour, puis « +n ».
7. **Objectif « publications par semaine »** : proposé seulement pour une activité qui suit des publications, jamais par
   défaut ; compté sur les publications passées en « Publiée » dans la semaine.
8. **Revue du dimanche** : « 2 publiées, 1 prête pour la suite » seulement s'il y a eu des publications ; rien sinon.
9. **Données** : collection `publications` du coffre, synchronisée et validée au transfert. Aucun identifiant de compte,
   aucun mot de passe, aucune API tierce. L'ancien type `Publication` du modèle initial, jamais utilisé, est remplacé.

## Plus tard

Publications récurrentes, duplication, export `.ics` d'une vue, vue de toutes les activités, rappel au cas par cas.
