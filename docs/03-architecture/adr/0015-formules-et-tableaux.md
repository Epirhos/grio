# ADR 0015 — Formules (KaTeX) et tableaux dans les notes

- Statut : accepté (20 déc. 2026)
- Contexte : J18, backlog N2 (P0, reporté depuis J2). Conception jugée par le panel d'experts.

## Décision
1. **Stockage** : `$…$` (dans la ligne) et `$$…$$` (bloc) restent tels quels dans le Markdown, compatibles Obsidian, Typora et Pandoc. Les tableaux sont des tableaux GFM.
2. **Rendu** : KaTeX embarqué (MIT), polices locales.
   - Il passe par `katex.render` dans un nœud du DOM, jamais par du HTML injecté. La CSP est inchangée.
   - Options : `trust: false` (pas de `\href`, `\url`…), taille et macros limitées, erreurs affichées sans bloquer, sortie HTML + MathML pour les lecteurs d'écran.
3. **Repérage strict des `$`** (`@grio/core/formules.ts`), selon la règle de Pandoc :
   - pas d'espace après le `$` ouvrant ni avant le `$` fermant ;
   - pas de chiffre après le `$` fermant ;
   - en plus, pas de ponctuation juste après le `$` ouvrant, et pas de `\$` à l'intérieur.
   - Ainsi « 5 $ et 10 $ » reste du texte. Un `\$` qui ouvrirait une formule reste échappé à l'enregistrement.
4. **Détecteurs** : le lexique (`:=`) et les cartes (`::`) ignorent l'intérieur des formules. Les cartes sont rendues avec leurs formules en révision.
5. **Saisie** :
   - taper `$x^2$` crée la formule ;
   - bouton « Formule » ou Ctrl M (la touche Ctrl aussi sur Mac, où Cmd M réduit la fenêtre) ;
   - éditeur avec aperçu en direct et aides pour lycéens : fraction, racine, virgule `{,}`, ℝ, vecteurs, intervalles, ∑, ∫, limite… ; cibles de 44 px ;
   - tableaux : bouton « Tableau » (3 × 3 avec en-tête), Tab et Entrée passent à la cellule suivante, barre « + / − ligne, colonne » ; pas de cellules fusionnées.
6. **IA, recherche, lexique** : la formule reste son texte LaTeX.
7. **Licences** : avis dans Réglages › À propos et dans `licences-tierces.txt`.

## Conséquences
- Le premier enregistrement normalise l'alignement des tableaux (Markdown valide). Ensuite, le texte est stable (testé).
- Un `\|` (‖) dans une formule placée dans un tableau devient `|` : limite connue de la syntaxe GFM.

## Plus tard
- Formule manuscrite au stylet convertie en LaTeX.
- Cache de rendu.
- Tri et alignement des colonnes.
- Export PDF.
