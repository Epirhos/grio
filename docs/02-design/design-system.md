# Grio — Design system

> **Remplacé pour l'apparence** par [direction-v2.md](direction-v2.md) (19 déc. 2026). Les sections 1, 5 et 6 restent indicatives ; couleurs, typographie et formes v1 sont obsolètes.

Source d'inspiration : les 3 maquettes de `docs/02-design/references/`. Les valeurs ci-dessous sont implémentées dans `packages/ui/src/tokens.css` (source de vérité pour le code).

## 1. Analyse des références

| Réf. | Fichier | Ce qu'on reprend | Ce qu'on adapte pour Grio |
| --- | --- | --- | --- |
| 01 | `ref-01-agenda-cartes-pastel.jpeg` | Agenda semaine avec **cartes pastel pleines** (jaune, bleu, lilas, rose) ; arborescence de projet dans la sidebar ; sélecteur de vue (Card / Blocks / Table) ; carte « Add New Task » en pointillés verts ; barre d'outils (filtres, couleurs) ; graphique d'activité en barres | Cartes = créneaux de cours et blocs de travail ; arborescence = **cursus → UE → prosit/séance** ; vues = Semaine / Frise / Liste ; barres = **journal de bord** (temps réel par matière) |
| 02 | `ref-02-timeline-panneau-droit.jpeg` | Frise horizontale avec **ligne « maintenant »** bleue ; cartes avec liseré coloré à gauche et pourcentage ; **panneau droit « Today »** (prochain créneau, échéances) ; bloc « Integrations » ; bouton bleu actif dans la nav | Frise du jour ; % = avancement des sous-tâches ; panneau droit = **Aujourd'hui + parking focus** ; intégrations = **sources** (iCal, Moodle, MCP) |
| 03 | `ref-03-dashboard-flux-calendrier.jpeg` | Effet **verre dépoli** ; graphe de flux (tâches reliées → jauge) ; **barre de progression en dégradé** violet → bleu ; mini-calendrier mensuel ; onglets « All / Completed / In progress » soulignés | Graphe = **réseau notion ↔ note ↔ tâche** ; dégradé = **jauge de maîtrise** ; mini-calendrier = navigation agenda ; onglets = filtres de tâches |

ADN commun : fond quasi noir légèrement bleuté, surfaces en couches (3 niveaux), accent violet/indigo, rayons généreux (16–24 px), typographie sans-serif géométrique, beaucoup d'air, avatars ronds empilés.

## 2. Couleurs

### Surfaces (thème sombre, par défaut)

| Token | Valeur | Usage |
| --- | --- | --- |
| `--bg` | `#0E0F13` | Fond de fenêtre |
| `--surface-1` | `#16171D` | Sidebar, panneaux |
| `--surface-2` | `#1E2028` | Cartes, champs |
| `--surface-3` | `#272A34` | Survol, éléments actifs |
| `--border` | `#2C2F3A` | Séparateurs |
| `--text` | `#F2F3F7` | Texte principal |
| `--text-muted` | `#9A9DAD` | Texte secondaire |
| `--text-faint` | `#5E6172` | Labels, heures |

Un thème clair est prévu (bascule soleil/lune, comme réf. 01) : mêmes noms de tokens, valeurs inversées dans `[data-theme="light"]`.

### Accent

| Token | Valeur | Usage |
| --- | --- | --- |
| `--accent` | `#7C6CF6` | Élément de nav actif, boutons primaires, focus |
| `--accent-2` | `#4F7CF7` | Ligne « maintenant », liens |
| `--accent-gradient` | `linear-gradient(90deg, #7C6CF6, #4F7CF7)` | Jauge de maîtrise, bouton « Capturer » |

### Pastels sémantiques (cartes pleines, texte sombre dessus)

Chaque **type d'objet** a sa couleur : l'élève reconnaît un objet sans lire.

| Token | Valeur | Objet Grio |
| --- | --- | --- |
| `--c-cours` | `#8DB4F7` (bleu) | Créneau de cours |
| `--c-tache` | `#F7DD7A` (jaune) | Tâche / livrable |
| `--c-note` | `#A99BF7` (lilas) | Note |
| `--c-revision` | `#F28AD9` (rose) | Session de révision / quiz |
| `--c-perso` | `#7FD8B0` (menthe) | Travail, entreprise, perso |
| `--on-pastel` | `#15161B` | Texte sur pastel (contraste ≥ 7:1) |

### États de maîtrise (carte de maîtrise)

| Token | Valeur | Sens |
| --- | --- | --- |
| `--m-acquis` | `#4ADE80` | Maîtrisée |
| `--m-fragile` | `#F5A524` | S'efface (courbe d'oubli) |
| `--m-neuf` | `#F0616D` | Jamais travaillée |

Principe « bienveillant mais honnête » : le rouge n'est **jamais** utilisé pour un retard de tâche. Une tâche en retard est simplement replanifiée (badge neutre « déplacée »).

## 3. Typographie

- **Police** : `Inter` (UI) — variable, libre, excellente lisibilité à petite taille. Repli : `system-ui`.
- **Code** : `JetBrains Mono`. **Formules** : KaTeX.

| Token | Taille / graisse | Usage |
| --- | --- | --- |
| `--fs-display` | 28 / 600 | Date du jour, titre d'écran |
| `--fs-h1` | 22 / 600 | Titre de note |
| `--fs-h2` | 17 / 600 | Titre de carte, section |
| `--fs-body` | 15 / 400 | Texte de note |
| `--fs-small` | 13 / 500 | Métadonnées, nav |
| `--fs-micro` | 11 / 500 | Heures, badges |

## 4. Forme, espacement, profondeur

- Échelle d'espacement : 4, 8, 12, 16, 20, 24, 32, 48 (`--sp-1` … `--sp-8`).
- Rayons : `--r-sm` 8 (badges), `--r-md` 12 (champs), `--r-lg` 16 (cartes), `--r-xl` 24 (panneaux, fenêtre).
- Ombre unique douce : `0 8px 24px rgba(0,0,0,.35)`. Pas d'ombres empilées.
- Verre dépoli (réf. 03) réservé aux **éléments flottants** (palette de commande, mode focus) : `backdrop-filter: blur(20px)` sur `rgba(22,23,29,.72)`.

## 5. Mises en page responsives

Une seule interface, trois dispositions. Les points de rupture se basent sur la largeur de la fenêtre, pas sur l'appareil (une fenêtre desktop étroite = disposition tablette).

| Disposition | Largeur | Navigation | Contenu | Panneau « Aujourd'hui » |
| --- | --- | --- | --- | --- |
| **Téléphone** | < 640 px | Barre d'onglets en bas (Aujourd'hui, Notes, Agenda, Tâches, Mémoire) | 1 colonne | Devient l'onglet « Aujourd'hui » |
| **Tablette** | 640–1199 px | Rail d'icônes à gauche (72 px), dépliable | 1 colonne large | Tiroir à droite (glisser) |
| **Bureau** | ≥ 1200 px | Sidebar complète (260 px) avec arborescence du cursus | Colonne centrale | Colonne fixe à droite (320 px) |

Règles transverses
- Cibles tactiles ≥ 44 px sur téléphone et tablette.
- Bouton **Capturer** toujours atteignable en un geste : bouton flottant (téléphone), en bas de sidebar (bureau, comme « Add New Project » réf. 01), raccourci `Ctrl/Cmd + N`.
- Tablette + stylet : la note passe en plein écran, panneaux masqués.
- Zones sûres iOS/Android respectées (`env(safe-area-inset-*)`).

## 6. Composants de base (MVP)

| Composant | Inspiré de | Rôle |
| --- | --- | --- |
| `SlotCard` | Cartes pastel réf. 01 | Créneau dans l'agenda (cours, tâche planifiée, révision) |
| `TaskCard` | Cartes à liseré réf. 02 | Tâche avec % de sous-tâches, échéance, membres |
| `MasteryGauge` | Barre dégradée réf. 03 | Jauge de maîtrise d'une notion |
| `ConceptGraph` | Graphe de flux réf. 03 | Réseau notion ↔ notes ↔ tâches |
| `NowLine` | Ligne bleue réf. 02 | Heure actuelle dans agenda/frise |
| `CursusTree` | Arborescence réf. 01 | Cursus → UE → prosit → séance |
| `TodayPanel` | Panneau « Today » réf. 02 | Prochain créneau, échéances, parking |
| `CaptureButton` | « Add New Project » réf. 01 | Capture contextuelle |
| `ViewSwitch` | Card/Blocks/Table réf. 01 | Semaine / Frise / Liste |
| `WeeklyBars` | Team Insights réf. 01 | Journal de bord : temps par matière |
| `DefinitionPopover` | — | Lexique vivant |
| `ParkingTray` | — | Idées hors sujet du mode focus |

## 7. Accessibilité

- Contraste texte ≥ 4.5:1 (AA) ; texte sur pastel = `--on-pastel`.
- La couleur n'est jamais le seul signal : chaque type d'objet a aussi une icône, chaque état de maîtrise un libellé.
- Navigation complète au clavier, focus visible (anneau `--accent` 2 px).
- `prefers-reduced-motion` respecté.

## 8. Prototype

`prototype/index.html` : maquette statique et responsive de l'écran principal, à ouvrir dans un navigateur et à redimensionner pour voir les 3 dispositions.
