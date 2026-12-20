# ADR 0019 — Exporter une note ou un cours (Markdown, PDF)

- Statut : accepté — 20 déc. 2026 (J22)
- Backlog : C7

## Contexte

L'élève doit pouvoir rendre un travail, réviser sur papier ou quitter Grio sans rien perdre. Les notes
contiennent des éléments propres à Grio : liens `[[…]]`, encre (blocs `grio-encre`), questions de révision.

## Décision

1. **Un clic** : « Exporter » (dans la note, et « Exporter le cours… » dans le menu d'un cours) ouvre deux cartes,
   **PDF** et **Markdown**, qui exportent tout de suite avec les réglages par défaut. Les options sont repliées.
2. **Markdown portable** (cœur, `markdownPortable`) : front matter retiré ; `[[…]]` → texte, ou lien relatif
   vers le fichier voisin dans l'export d'un cours ; formules gardées en `$…$` (Pandoc, Obsidian, Typora).
   L'encre devient une **image SVG autonome** (couleurs résolues, aucune référence externe) : une note avec
   un dessin part donc en **.zip** (md + `images/`). Le dessin n'est jamais réduit à une mention en silence.
3. **Cours** : un zip de fichiers .md (noms sûrs sous Windows, dédoublonnés), ou un PDF unique avec page de garde
   (nom du cours, **nom de l'élève facultatif**, date, sommaire). **Notes privées exclues par défaut** ; case pour
   les inclure, avec l'avertissement « le fichier exporté n'est pas protégé ».
4. **Masquer les réponses** : chaque réponse devient « ………… » et un **Corrigé** numéroté est ajouté en fin de
   document (pas de trou inutile). « ___ » seul sur une ligne serait un trait horizontal en Markdown : évité.
5. **PDF par l'impression de la vue web** : rendu en lecture seule avec les mêmes extensions que l'éditeur
   (KaTeX, tableaux, encre vectorielle), feuille `@media print` (A4, marges 2 cm, une note par page),
   numéros de page via les marges `@page` (Chromium/WebView2 ; à vérifier sous WebKit macOS et Linux).
   Le titre du document devient le nom proposé pour le fichier. Aucune ressource distante, aucun filigrane,
   aucune métadonnée (pas de chemin du coffre ni d'identifiant).
6. **Android** : plugin intégré « impression » (`ImpressionPlugin.kt`), **une seule commande** `imprimer`
   (permission `impression:allow-imprimer`), qui confie la page préparée à `PrintManager` via
   `WebView.createPrintDocumentAdapter` (« Enregistrer en PDF »). La page reste en mode impression jusqu'au
   retour dans Grio. iOS : plus tard.
7. Écriture du fichier : boîte « Enregistrer sous » du système ; l'accès se limite au fichier choisi
   (`fs:allow-write-file` ajouté pour le zip).

## Conséquences

- Le zip est écrit sans compression par le cœur (CRC-32, dates fixes) : simple, sans dépendance.
- Plus tard : DOCX, paquet de cartes Anki, PDF annotable, export du coffre entier, PDF sur iOS.
