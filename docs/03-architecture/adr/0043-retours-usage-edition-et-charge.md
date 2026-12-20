# ADR 0043 — Retours d'usage : édition, planche, tableur, graphiques et tenue en charge (J46)

## Contexte
Premiers essais réels de l'utilisateur, avec captures. Ce qui manquait ou était cassé :
- dans les notes : image ni redimensionnable ni déplaçable, pas de souligné ni de barré, barre d'outils lourde, outils du tableau sommaires ;
- sur la planche : la souris et le doigt n'avaient pas les aides du stylet, la couleur d'un élément ne se changeait pas, saisie des post-its et des textes à vérifier ;
- titre de note facultatif mais jamais rempli ;
- si… alors jugé « inutile et mal fait » ;
- crainte d'un alourdissement avec des centaines de notes ;
- compagnon impossible à activer ;
- dictée en échec (« le service ne répond pas ») ;
- nuancier d'activité cassé.

Avis du panel, par ordre de priorité : barre d'outils, titre auto, tenue en charge, gestes et couleur, si… alors, tableur et graphiques, recherche web légère.

## Décision
1. **Barre de la note** : groupes d'icônes (Texte, Apprendre, Insérer, Voix), avec infobulles uniques en position fixe (`data-tip`, raccourci affiché), cibles de 44 px au toucher. Souligné (`<u>` en Markdown) et barré (`~~`).
2. **Images** :
   - Taille : poignées d'angle, ratio conservé ; trois tailles prêtes à l'emploi.
   - Place : gauche, centre, droite (le texte coule autour). L'image sélectionnée se glisse pour être déplacée.
   - Stockage : largeur et place vont dans le titre Markdown de l'image (`"grio:l=60;p=droite"`), donc le fichier reste du Markdown standard.
3. **Tableau** : barre flottante posée sur le tableau. Lignes et colonnes de chaque côté, en-tête, fusion, référence de la cellule courante (B3), « Graphique ».
4. **Tableur léger** (`core/tableur`) :
   - Formules : une cellule qui commence par « = » est une formule. Fonctions en liste fermée (SOMME, MOYENNE, MIN, MAX, NB, SI, ARRONDI, ABS), références A1, plages, priorités, décimales à la française.
   - Sécurité : analyseur écrit à la main, sans `eval`. Erreurs explicites : #DIV/0, #CYCLE, #NOM, #REF.
   - Affichage : le texte de la formule reste dans le fichier ; une décoration montre le résultat, sauf dans la cellule où se trouve le curseur.
5. **Graphiques** (`core/graphique`, bloc `grio-graphique`) :
   - Types : barres, courbe, camembert, nuage de points. Données écrites dans le bloc, ou « tableau au-dessus » suivi en direct.
   - Dessin : SVG sans librairie, à l'échelle réelle.
   - Accessibilité : survol, légende dès deux séries, données en tableau, texte alternatif.
   - Couleurs : tokens `--serie-1..5` (bleu, ambre, vert, violet, rose). Ordre fixe, validé par script (bande de luminosité, daltonisme, contraste) en clair et en sombre ; une 6ᵉ part rejoint « Autres ».
6. **Formes parfaites** (`core/formes`) :
   - Geste : rester immobile 400 ms en fin de trait, à la souris, au doigt ou au stylet. Formes reconnues : trait droit, ligne brisée, cercle, ellipse, triangle, rectangle.
   - Stockage : le résultat reste un trait ordinaire, sans nouveau format à stocker ni à valider. Ctrl Z rend le trait d'origine.
   - Portée : planche et blocs d'écriture.
7. **Planche** :
   - Traits sélectionnables.
   - Barre contextuelle : couleur du trait, teinte du post-it, « Écrire », « Supprimer ». Nuancier du stylo.
   - Correctif : l'appui qui crée un objet ne vole plus le focus au champ.
   - Correctif : le texte est enregistré même si le champ disparaît sans perdre le focus.
8. **Titre automatique** : en quittant une note sans titre, on prend son premier intertitre, sinon les 6 premiers mots de la première phrase, sinon « Note du jj/mm ». Ce titre est marqué automatique (`titre_auto`) ; un titre tapé à la main l'arrête.
9. **Si… alors refait** (« Quand je commence ») : replié par défaut, en bas de la fiche, deux champs courts (« Quand » / « je ») avec des propositions à toucher. Il est toujours rappelé dans « Prochain pas » et au début du focus.
10. **Tenue en charge** :
    - Disposition de la carte : la répulsion passe par une grille (coût linéaire), et le nombre d'itérations s'adapte à la taille.
    - Au-delà de 150 notes reliées, la carte montre les notes les plus reliées, ou le voisinage à deux liens de la note choisie.
    - Liste : affichage progressif plus `content-visibility`.
    - Cartes de révision : mises en cache par objet note.
    - Budgets, testés à 1 000 notes : écran Notes 232 ms (budget 300), carte 128 ms, frappe 24 ms.
11. **Dictée dans l'app (Windows)** : WebView2 n'offre pas de reconnaissance vocale. Le micro ouvre donc la dictée de Windows (Win + H) avec la commande étroite `dicter_systeme`, qui ne fait que cela. La dictée en ligne reste réservée à un vrai navigateur, avec accord.
12. **Correctifs** :
    - compagnon : création de fenêtre asynchrone (blocage de WebView2) ;
    - nuancier d'activité : collision de classe `.anneau` ;
    - site prérempli dans « Citer ».
13. **Ctrl K** : « ? » en tête cherche directement sur le web, dans le panneau Sources (sans barre d'adresse ni onglets).

## Conséquences
- Le fichier Markdown reste lisible ailleurs : formules en texte, graphique en bloc de code, taille d'image dans le titre.
- La liste fermée de fonctions et l'absence d'`eval` bornent le tableur. Pour des tableurs plus riches : import CSV plus tard.
- Toujours plus tard : « Convertir en texte » le manuscrit (OCR appliqué à l'encre), et des formes plus riches comme les flèches.
