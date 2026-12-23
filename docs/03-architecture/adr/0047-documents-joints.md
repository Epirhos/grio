# ADR 0047 — Documents joints aux notes, lus dans un onglet de Sources (J50)

## Contexte
Après J49 (le texte d'un fichier devient une note), l'élève veut garder **le fichier lui-même** dans la note et le **voir** à côté, dans l'emplacement du navigateur, idéalement dans un onglet.

## Décision
- **Stockage** : `documents/<id>.<ext>` dans le coffre (module Rust `documents.rs`).
  - Extensions d'une liste fermée (pdf, docx, md, txt) ; signature vérifiée ; 50 Mo au plus ; écriture atomique.
  - Aucun chemin ne vient de l'interface.
- **Dans la note** : un bloc `grio-document` (JSON d'une ligne), rendu en carte (nom, type, taille) avec quatre actions :
  - **Ouvrir à côté** : un onglet de Sources ; le PDF s'affiche dans la visionneuse intégrée de la vue web (WebView2 sur Windows), donc zoom, recherche et impression sans dépendance ajoutée ;
  - **Ouvrir dans Word / Application** : l'application du système, pour la liste fermée seulement, jamais un exécutable ;
  - **Texte dans la note** : le lecteur de J49, insère le texte sous la carte ;
  - **Retirer** : le fichier reste dans le coffre.
- **Sécurité de la vue Sources** :
  - elle n'accepte une adresse `file:` que si c'est exactement le document que Rust vient d'autoriser (`DOCUMENT_PERMIS`) ;
  - elle n'a toujours aucune permission Tauri ;
  - citer, garder, épingler et « ouvrir dans le navigateur » sont désactivés sur un document.
- **Import depuis la liste des notes** : pour un PDF ou un Word, la note créée commence par la carte du document, suivie de son texte.

## Conséquences
- Le rendu du PDF dépend du moteur web du système. Il est attendu sur Windows (WebView2) et macOS (WebKit) ; il est à vérifier sur Linux.
- Un document qu'aucune note n'utilise reste dans le coffre. Le ménage (corbeille à 30 jours, comme pour les photos) est à faire.
- Le Word ne s'affiche pas dans Sources : il s'ouvre dans Word, ou son texte vient dans la note.
