# ADR 0017 — Sources : vue web enfant, citation et lanceur (ordinateur)

- Statut : accepté — 20 déc. 2026 (J20) ; précise l'ADR 0003 pour l'ordinateur
- Backlog : S1, S2, S3 (ordinateur)

## Contexte

Ouvrir un site à côté d'une note, citer un passage avec sa source, et atteindre ses sites en deux touches,
sans affaiblir la sécurité de Grio (CSP stricte, commandes étroites, IA uniquement via MCP).

## Décision

1. **Vue web enfant** (`Window::add_child`, fonctionnalité `unstable` de Tauri) de libellé `sources`, posée
   sur l'emplacement `.vue-web` du panneau (33 % de la largeur par défaut, réglable de 320 px à 60 %).
   **Aucune capability** ne vise ce libellé : la page n'a pas d'accès IPC.
   - Profil séparé (`sources-profil` dans les données locales) ; bouton « Effacer les données de navigation ».
   - Seules les adresses http/https sont chargées ; `file:`, `javascript:`, `data:`, schémas d'applications : refusés.
   - Fenêtres surgissantes refusées : bandeau « Ouvrir ici / Avec le navigateur ». Téléchargements refusés :
     « Avec le navigateur ». Permissions (caméra, micro, position, notifications…) : toujours refusées.
   - Aucun historique enregistré par Grio. À la place : « Sources de cette note » (déduites des citations)
     et les **sites épinglés** (nouvelle collection synchronisée `sites`, rattachables à un cours).
2. **Deux canaux page → Grio, sans IPC** : un script d'initialisation transforme Ctrl K, Ctrl Maj C et Ctrl W
   en navigation `grio-raccourci://…` ; la capture déclenche une navigation `grio-capture://…`. Rust intercepte
   (`on_navigation`), **annule** la navigation, et transmet à la fenêtre principale.
3. **Capture = donnée hostile.** Jeton à usage unique (10 s) posé par le clic « Citer » — simple garde-fou,
   la page peut le lire. Rust borne chaque champ, retire les caractères de contrôle et **relit lui-même l'URL
   de la vue** (la page ne la fournit pas). Le cœur revalide (`extraitValide`) puis échappe le Markdown.
   Les métadonnées (titre, auteur, date) sont présentées comme « à vérifier » et modifiables.
4. **Droit de citation** : 1 500 caractères au plus ; au-delà de 600, invitation à reformuler.
   Date de consultation automatique. Formats « Simple » ou **APA** (mémorisé). Lien « fragment de texte »
   (`#:~:text=`) pour revenir au passage.
5. **Lanceur Ctrl K** : notes d'abord, puis sites épinglés, puis adresse, mot-clé (`wiki`, `def` → CNRTL,
   `conj`, `trad`) ou recherche. Moteur choisi au premier usage, **sans présélection**
   (Qwant, Ecosia, DuckDuckGo, Google) ; modifiable dans Réglages.
6. **Dialogues Grio** : la vue native passerait au-dessus ; elle est cachée pendant tout dialogue et
   remplacée par une carte « Page en pause » (titre de la page). Le panel demandait une capture figée de la page :
   Tauri n'offre pas d'API d'instantané multiplateforme ; la carte est le compromis retenu.
7. **Repli** si `add_child` change ou casse : une `WebviewWindow` séparée ancrée à la fenêtre principale, mêmes
   commandes et mêmes règles (rien à changer côté interface hormis le placement).
8. Android et iOS : pas de Sources dans ce jalon (bouton masqué).

## Conséquences

- Fonctionnalité `unstable` de Tauri activée : à surveiller à chaque mise à jour de Tauri.
- Le contenu capturé n'est jamais fiable ; aucun outil MCP ne lit les pages ouvertes.
- Plus tard : Android, liste de sites autorisés côté parent, PDF, capture d'image, export BibTeX/Zotero,
  surlignage persistant, mode lecture hors ligne (S5), bouclier de distractions (S4).
