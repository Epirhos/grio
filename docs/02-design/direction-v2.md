# Grio — Direction de design v2

**Statut : direction de référence à partir du 19 déc. 2026.** Remplace l'apparence v1 (`design-system.md` §2–4 et `prototype/`). Les idées de la revue simplicité (`propositions/`) restent valides ; seule leur exécution change.

---

## 0. Le rôle (à reprendre pour chaque tâche de design)

> **Designer produit senior, spécialiste interfaces multiplateformes et saisie au stylet.**

Connaissances mobilisées à chaque tâche :

| Domaine | Référentiel |
| --- | --- |
| Plateformes | Apple HIG (iOS, iPadOS, macOS), Material 3 (Android, grands écrans), Fluent 2 (Windows) |
| Saisie au stylet | Apple Pencil (Scribble, double-tap, survol), Windows Ink / Surface Pen, S Pen, Pointer Events W3C (`pointerType`, pression, inclinaison) |
| Systèmes de design | Tokens en 3 couches (primitif → sémantique → composant), échelles typographiques, grilles de 4 px |
| Accessibilité | WCAG 2.2 AA, cibles ≥ 44 pt (Apple) / 48 dp (Android), Dynamic Type, lecteurs d'écran, `prefers-reduced-motion` |
| Références de qualité | Things 3, Linear, Apple Notes et Calendrier, Notion Calendar, Craft, GoodNotes |

Contraintes fixes :
1. Une seule base de code (Tauri 2), **deux architectures** : Large et Compact (§3).
2. **Tout écran tactile accepte le stylet et l'écriture manuscrite** (§4).
3. Fonctionne hors-ligne, clair **et** sombre, du 360 px au 2560 px.
4. Les règles de simplicité de la revue : 4 entrées, un bouton Ajouter, les mots de l'élève, fonctions qui apparaissent au bon moment.
5. Aucune décision visuelle sans fonction : si un élément ne sert pas à comprendre ou à agir, il part.

---

## 1. Pourquoi la v1 « fait IA » (et ce qu'on interdit)

| Tic visuel v1 | Pourquoi ça sonne « généré » | Règle v2 |
| --- | --- | --- |
| Dégradés violet → bleu, texte en dégradé | La signature visuelle n° 1 des interfaces générées en 2024-2026 | **Aucun dégradé.** Aplats uniquement. |
| Halos lumineux (`box-shadow` colorés) | Effet « néon » sans fonction | Ombres neutres, seulement sur ce qui flotte (menus, feuilles) |
| Cartes pastel pleines partout | Tout crie en même temps, plus de hiérarchie | Couleur = **pastille de 8 px ou liseré de 3 px**, fond teinté à 8–12 % maximum |
| Emojis comme icônes (📷 🎙 ✨ 👋) | Raccourci de prototype, rendu différent par système | **Icônes au trait 1,5 px** (jeu Lucide), même taille, même graisse |
| Surtitres en capitales espacées, cercles numérotés | Gabarit de « landing page » | Hiérarchie portée par **taille et graisse** du texte, pas par des décorations |
| Rayons 16–24 px partout, cartes dans des cartes | Mollesse, aucune structure | Rayons 6 / 10 / 14 ; **séparateurs fins** plutôt que des boîtes |
| Fond sombre avec halo radial | Ambiance « dashboard Dribbble » | Fond uni ; le clair est un mode à part entière |
| Violet comme accent | Couleur par défaut des outils IA | Accent unique **bleu encre** (lié au stylo et à l'écriture) |
| « Salut Ndy 👋 » | Familiarité forcée | Date et contexte, sobrement |

Test rapide avant de livrer un écran : *si on enlève toutes les couleurs, l'écran reste-t-il lisible et hiérarchisé ?* Si non, la hiérarchie dépend de la décoration : à refaire.

---

## 2. Fondations visuelles v2

Implémentées dans `packages/ui/src/tokens.css`.

### Couleur

| Rôle | Clair | Sombre |
| --- | --- | --- |
| Fond | `#FFFFFF` | `#161616` |
| Surface (barre latérale, panneaux) | `#F7F7F5` | `#1C1C1C` |
| Surface élevée (menus, feuilles) | `#FFFFFF` + ombre | `#242424` |
| Séparateur | `#EAEAE7` | `#2A2A2A` |
| Texte | `#1B1B1A` | `#ECECEA` |
| Texte secondaire | `#6E6E69` | `#9B9B96` |
| Texte tertiaire | `#A5A5A0` | `#64645F` |
| **Accent (bleu encre)** | `#2F5BD3` | `#6E93F2` |

Couleurs de matières (6, choisies par l'élève, jamais en aplat plein) : bleu `#3E7BE6`, ambre `#C98A12`, vert `#2F9A68`, rose `#D04F75`, violet `#7F63D1`, sarcelle `#22939A`.
Usage : pastille 8 px, liseré 3 px à gauche d'un événement, fond d'événement teinté à 10 %.

Couleurs d'état : réussite `#2F9A68`, attention `#C98A12`. **Pas de rouge** dans l'usage courant (réservé aux erreurs système).

### Typographie

- **Inter** (variable), repli `Segoe UI Variable` / `SF Pro` / `Roboto` selon le système.
- Chiffres tabulaires pour heures et durées (`font-variant-numeric: tabular-nums`).
- Échelle : 12 · 13 · 15 · 17 · 22 · 28. Graisses : 400, 500, 600 uniquement.
- Titres ≥ 22 px : approche serrée `-0.02em`.
- Corps de note : 16 px (Compact) / 17 px (Large), interligne 1,55, largeur de lecture max 68 caractères.

### Forme et espace

- Grille de 4 px. Rayons : 6 (boutons, champs), 10 (cartes, événements), 14 (feuilles, fenêtres).
- Séparateurs 1 px ; on groupe par l'espace avant de grouper par des boîtes.
- Ombres : uniquement pour ce qui flotte — `0 1px 2px rgba(0,0,0,.06), 0 8px 24px rgba(0,0,0,.08)` (clair).
- Mouvement : 150–220 ms, `cubic-bezier(.2,.8,.2,1)` ; aucune animation décorative.

### Icônes

Jeu unique **Lucide**, trait 1,5 px, 20 px (Large) / 24 px (Compact). Icône seule = libellé accessible obligatoire.

---

## 3. Deux architectures

La disposition dépend de la **largeur de fenêtre**, pas de l'appareil (une fenêtre étroite sur PC passe en Compact).

### Large — ordinateur et tablette (≥ 700 px)

```
┌───────────┬─────────────────────────────────┬──────────────┐
│ Barre     │ Contenu                         │ Inspecteur   │
│ latérale  │ (Aujourd'hui, note, planning…)  │ (optionnel)  │
│ 240 px    │                                 │ 300 px       │
│ repliable │                                 │ ≥ 1200 px    │
└───────────┴─────────────────────────────────┴──────────────┘
```

- **Barre latérale** : Aujourd'hui · Mes cours · Planning · Réviser, puis la liste des matières (pastilles). Bouton « Nouveau » en haut. Repliée en rail de 56 px entre 700 et 1024 px.
- **Inspecteur** : détails de l'élément sélectionné (tâche, cours, définition). N'apparaît qu'au-dessus de 1200 px ; sinon en feuille latérale.
- **Tablette** : même structure. En note, **mode cahier** : barre latérale et inspecteur se masquent, la barre d'outils stylet flotte.
- **PC tactile** (Surface, portables convertibles) : la densité passe automatiquement en « confortable » (cibles 44 px) dès qu'un appui tactile ou stylet est détecté (`pointer: coarse` ou premier `pointerdown` de type `touch`/`pen`).

### Compact — téléphone (< 700 px)

```
┌─────────────────────┐
│ Titre grand format   │
│                     │
│ Contenu (1 colonne) │
│                     │
├─────────────────────┤
│ ⌂   ▢   ＋   ▦   ◎  │  barre d'onglets + Nouveau au centre
└─────────────────────┘
```

- 4 onglets + bouton Nouveau central.
- Les détails s'ouvrent en **feuilles** (sheets) à 2 hauteurs (moyenne / pleine), jamais en pop-up.
- Titres grand format qui se réduisent au défilement (convention iOS, adaptée sur Android).
- Gestes : balayer une tâche → faite (droite) ou reporter (gauche).

### Correspondances

| Fonction | Large | Compact |
| --- | --- | --- |
| Navigation | Barre latérale | Barre d'onglets |
| Détail d'un élément | Inspecteur | Feuille |
| Nouveau | Bouton en haut de barre latérale + `Ctrl/Cmd+N` | Bouton central |
| Planning | Semaine (7 colonnes) + tâches non planifiées | Jour, balayage horizontal entre jours |
| Note | Page centrée + inspecteur (notions, définitions) | Page plein écran, notions en bas |

---

## 4. Stylet et écriture manuscrite

> Détail des fonctions familières aux utilisateurs d'iPad (Pencil, Scribble, PencilKit) : [stylet-ipad.md](stylet-ipad.md). Personnalisation : [personnalisation.md](personnalisation.md).

### Principe

**Le stylet écrit, le doigt manipule.** Aucun mode à activer : Grio lit `pointerType` (`pen` / `touch` / `mouse`).

| Entrée | Dans une note | Ailleurs |
| --- | --- | --- |
| Stylet | Écrit / dessine (encre) | Écrit dans n'importe quel champ → converti en texte (Scribble iPadOS, Windows Ink, équivalent Android) |
| Doigt | Fait défiler, zoome (2 doigts) | Navigation normale |
| Paume | Ignorée (rejet de paume) | Ignorée |
| Bouton du stylet / double-tap Pencil | Gomme | — |
| Clavier | Texte | Texte |

Option « Écrire aussi au doigt » pour les téléphones et tablettes sans stylet.

### Notes mixtes

- Une note est une suite de **blocs** : texte, encre, image, formule. L'encre est un bloc à part entière (pas un calque par-dessus la page) : elle se range, se déplace et se synchronise comme le reste.
- Le bloc d'encre s'agrandit vers le bas quand on écrit près de son bord : pas de pagination imposée.
- **Lasso** (outil ou appui long du stylet) sur une sélection d'encre : *Convertir en texte*, *Convertir en formule*, *Relier à une notion*, *Créer une carte de révision*, *Déplacer*.
- Recherche dans l'écriture manuscrite : reconnaissance faite **sur l'appareil**, indexée avec le texte (cohérent avec le local-first).
- Format de stockage : traits vectoriels (points x, y, pression, inclinaison, horodatage) en JSON à côté du Markdown ; rendu SVG en export.

### Barre d'outils stylet

Flottante, déplaçable, réduite à l'essentiel : stylo · surligneur · gomme · lasso · 3 couleurs · épaisseur. Elle apparaît au premier contact du stylet et se masque après 4 s sans écrire. Position mémorisée par appareil, côté main dominante.

### Par plateforme

| Plateforme | Ce qu'on utilise | Remarque |
| --- | --- | --- |
| iPadOS | Pointer Events (pression, inclinaison) dans WKWebView ; plugin natif PencilKit si latence > 20 ms | Scribble fonctionne nativement dans les champs |
| Android (tablettes, S Pen) | Pointer Events dans la WebView ; plugin Kotlin (prédiction de mouvement, API Ink Jetpack) si nécessaire | Tester Samsung + Lenovo |
| Windows tactile | Pointer Events dans WebView2 (Windows Ink) | Surface Pen : bouton arrière = gomme |
| iPhone / téléphones Android | Écriture au doigt optionnelle, conversion en texte | Pas d'encre par défaut |
| macOS / Linux sans tactile | Souris et clavier ; l'encre existante s'affiche et se lit | Tablettes graphiques via Pointer Events |

Cible de performance : latence trait < 20 ms ; rendu sur `<canvas>` en couche dédiée, prédiction de point si la plateforme le permet.
