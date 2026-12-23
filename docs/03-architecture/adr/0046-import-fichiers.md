# ADR 0046 — Importer Markdown, texte, Word et PDF dans les notes (J49)

## Contexte
L'élève a des cours en PDF (envoyés par les profs), en Word (ses devoirs), en Markdown (Obsidian, Notion). Question posée au panel : faut-il les intégrer aux notes, ou ouvrir les fichiers locaux dans l'app ?

## Décision
- **Le texte devient une note modifiable.** On ne fait pas une visionneuse : tout ce que Grio sait faire (liens, cartes de révision, recherche, encre) s'applique au texte importé.
- **Lecture pure, sur l'appareil** (`packages/core/src/importer.ts`) :
  - aucune dépendance ajoutée, aucun envoi ;
  - la décompression passe par `DecompressionStream`, native du navigateur ;
  - rien du fichier n'est exécuté.
- **Markdown** : l'entête YAML est retirée ; le titre vient du premier « # », sinon du nom du fichier.
- **Word (.docx)** : lecteur zip minimal, puis `document.xml` converti en titres, listes, gras, italique et tableaux. La mise en page fine est perdue, et on le dit.
- **PDF** :
  - le texte est lu au mieux : flux compressés, polices simples ou avec table ToUnicode, pages séparées par « --- » ;
  - un PDF scanné ou protégé est signalé honnêtement, rien n'est inventé ; pour un scan, l'élève est renvoyé vers la photo, lue sur l'appareil.
- **Taille** : 25 Mo au plus.
- **Où** :
  - bouton « Importer » de la liste des notes (une note par fichier, dans « À ranger ») ;
  - outil « Importer un fichier » dans la barre de la note (insertion au curseur).

## Conséquences
- Restent à faire :
  - l'aperçu fidèle d'un PDF (rendu des pages et annotation au stylet), qui demande un moteur de rendu ;
  - l'import en glisser-déposer sur la fenêtre.
- Installeur Windows à la demande : le workflow `installeur-windows.yml` se lance quand on pousse une étiquette `installeur-*`. Le build de chaque push reste suspendu.
