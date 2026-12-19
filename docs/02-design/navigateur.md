# Navigateur intégré : « Sources »

> Pas un navigateur de plus : **l'endroit où le web devient du cours**. On y lit, on y prend des notes, on y cite, et on y accède en deux touches.
> Rôle : [direction v2](direction-v2.md). Décision technique : [ADR 0003](../03-architecture/adr/0003-navigateur-sources.md).

## 1. Le problème réel

Un élève passe sa séance à jongler entre Moodle, Teams, un PDF, Wikipédia, un tutoriel YouTube et sa note. Chaque aller-retour coûte de l'attention, chaque copier-coller perd la source, et il retrouve rarement « ce site de la semaine dernière ». Les distractions sont à un onglet.

## 2. Le principe : chaque page est une **source** rattachée au Fil

Une page ouverte depuis Grio est automatiquement reliée au cours, à la tâche ou à la séance en cours (moteur de contexte). Elle n'est pas « dans l'historique » : elle est **dans le cours**.

## 3. Six fonctions, aucune gadget

| # | Fonction | Ce que fait l'élève | Version |
| --- | --- | --- | --- |
| 1 | **Côte à côte** | Page à gauche, note à droite (ordinateur, tablette). Sur téléphone : la page en plein écran, la note en feuille du bas. | MVP |
| 2 | **Capturer avec la source** | Sélectionner du texte → *Ajouter à la note* : la citation arrive avec titre, auteur, date, lien et un retour exact vers le passage. Aussi *Faire une carte* et *Poser une question*. | MVP |
| 3 | **Lecture** | Mode lecture (texte propre, police des notes, papier de l'élève). Copie hors ligne en Markdown dans le coffre, pour usage personnel. | MVP |
| 4 | **Annoter au stylet** | Écrire, surligner et entourer **sur la page**. Les annotations sont ancrées au texte (sélecteur de citation du standard W3C Web Annotation) et réapparaissent quand on revient sur la page. | V2 |
| 5 | **Fil de recherche** | L'historique est regroupé par séance et par tâche (« CER Prosit 3 : 7 pages, 3 citations »), pas en liste chronologique. On reprend une recherche là où on l'a laissée. | V2 |
| 6 | **Bouclier de séance** | Pendant une séance, les sites que l'élève a listés comme distractions sont mis en pause, avec un écran calme et la tâche en cours. Contournable en un tap : on aide, on ne punit pas. | MVP |

Pas d'extensions, pas de favoris en arbre, pas de gestion d'onglets complexe : les **sources** remplacent les onglets.

## 4. Accès rapide : 2 touches, partout

### 4.1 Le Lanceur (Ctrl K / ⌘K, ou glisser vers le bas sur téléphone)
Une seule barre pour **tout** : notes, tâches, cours, cartes, commandes **et** sites.
- `moodle` → ouvre directement **ton** cours Moodle de la matière en cours, pas la page d'accueil.
- Mots-clés personnels, comme les « mots-clés » de Firefox : `w diffie-hellman` → Wikipédia ; `yt` → YouTube ; `s rsa` → Google Scholar ; `dict` → dictionnaire. Une liste par défaut est fournie, et l'élève peut ajouter les siens.
- Une URL collée s'ouvre en source ; une phrase cherche d'abord **dans les notes de l'élève**, puis sur le web.
- Résultats classés selon le contexte : pendant le cours de Mathématiques, les ressources de maths remontent.

### 4.2 Les Raccourcis de matière
Chaque matière a 3 à 6 liens épinglés (Moodle du cours, Teams du groupe, manuel en ligne, outil comme TryHackMe). Ils apparaissent :
- dans la carte « En ce moment » pendant le cours : **zéro recherche** ;
- en haut de la page de la matière ;
- dans le Lanceur.

Ajout en un geste : « Épingler à Cybersécurité » depuis n'importe quelle page.

### 4.3 Depuis l'extérieur de Grio
| Plateforme | Accès |
| --- | --- |
| Windows, macOS, Linux | **Raccourci global** (ex. Ctrl Maj Espace) : le Lanceur s'ouvre par-dessus n'importe quelle app (plugin `global-shortcut` de Tauri). |
| iPhone, iPad | **Partager → Grio** depuis Safari ou n'importe quelle app ; widget ; bouton Action et Raccourcis via App Intents ; contrôle du Centre de contrôle. |
| Android | **Partager → Grio** ; tuile des Réglages rapides ; widget. |

Tout lien partagé vers Grio devient une source rattachée au contexte, lisible plus tard dans « À lire » de la matière.

## 5. Sécurité et vie privée (non négociables)

- Le contenu web s'affiche dans une vue web **séparée**, sans aucun accès aux commandes Tauri de l'app : pas de pont IPC pour les origines distantes. Les capacités Tauri sont limitées à la vue de l'app.
- Cookies et sessions isolés dans un profil Grio, effaçables en un geste.
- Le texte d'une page web est une **donnée non fiable** pour l'IA. Il est marqué comme tel dans les outils MCP pour se protéger de l'injection de consignes cachées dans une page. Toute écriture IA reste une proposition validée par l'élève.
- Pas de bloqueur caché, pas de pistage. Le bouclier ne s'applique qu'aux sites choisis par l'élève et seulement dans Grio.
- Copie hors ligne = usage privé de l'élève (copie privée). Le partage d'une source dans un groupe partage **le lien et les citations**, pas la page copiée.

## 6. Ce que Grio ne fait pas

- Remplacer le navigateur principal de l'élève.
- Gérer des mots de passe ou des paiements : les sites d'authentification lourde (ENT, banque) s'ouvrent dans le navigateur système, ou dans la vue système sur mobile (SFSafariViewController, Custom Tabs).
