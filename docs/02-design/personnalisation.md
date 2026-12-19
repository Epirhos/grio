# Personnalisation : « se sentir chez soi »

Rôle : designer produit senior (voir `direction-v2.md` §0). Objectif : **deux élèves posent leur téléphone côte à côte et reconnaissent le leur d'un coup d'œil**, et un passant reconnaît Grio dans les deux cas.

## Principe : on personnalise la surface, pas la structure

| Verrouillé (l'identité Grio) | Personnalisable (l'identité de l'élève) |
| --- | --- |
| Logo, nom, police Inter, jeu d'icônes | **Sa trame** : motif tissé unique |
| Les deux architectures, la navigation à 4 entrées | **Son encre** : couleur d'accent |
| Grille, espacements, rayons, mouvement | **Son papier** : fond des notes |
| Sens des couleurs (matières, états) | **Ses matières** : couleur et icône |
| Contraste minimal AA, cibles tactiles | **Son ambiance** : thème et teinte des surfaces |
| | **Son icône d'app**, sa photo ou son monogramme |

La structure ne bouge jamais : un élève qui aide un camarade retrouve tout au même endroit, quel que soit l'habillage.

## Les leviers

### 1. Ta trame (le signe distinctif)

Un **motif tissé** (sergé) généré à partir de 2 ou 3 couleurs et d'un nombre aléatoire. Chaque trame est unique, mais toutes partagent la même grammaire visuelle : on reconnaît « une trame Grio » comme on reconnaît un tissu d'une même maison.

Où elle apparaît, avec discrétion :
- bandeau en haut de l'écran Aujourd'hui (téléphone) ou de la barre latérale (ordinateur, tablette) ;
- fond de l'icône d'app (iOS, Android et Windows permettent des icônes alternatives) ;
- écran de verrouillage de l'app, carte de profil, en-tête des notes partagées (le camarade voit de qui vient la note) ;
- widgets.

Bouton « Tisser une autre » pour régénérer. Couleurs proposées à partir de l'encre choisie.

### 2. Ton encre (accent)

8 encres présélectionnées, toutes testées en clair et en sombre (contraste ≥ 4,5:1 sur le fond) :
Bleu encre (défaut), Indigo, Sarcelle, Vert sapin, Ocre, Terracotta, Framboise, Graphite.
Pas de sélecteur libre : il permettrait des couleurs illisibles et casserait la cohérence.

### 3. Ton papier (notes)

Blanc · Ligné · Quadrillé 5 mm · Pointillé · **Seyès** (grands carreaux, le cahier français) · Ivoire (teinte chaude).
Réglable par défaut et note par note. Indispensable pour l'écriture au stylet.

### 4. Ton ambiance

- Thème : clair, sombre, automatique.
- Teinte des surfaces : neutre, chaude, froide (variation très légère des gris).
- Densité : confortable ou compacte (ordinateur).
- Police des notes : Inter, Literata (lecture longue), Lexend (lisibilité, conseillée en cas de dyslexie).

### 5. Tes matières

Couleur (parmi les 6 couleurs de matières), icône (jeu de 40 icônes au trait) et nom court. C'est déjà le cœur de la lecture de l'agenda.

### 6. Ton écran Aujourd'hui

Ordre et visibilité des blocs (En ce moment, À faire, Réviser, Ma journée, Objectif de la semaine). Rien d'autre : pas de tableau de bord libre.

## Éviter la paralysie du choix

- **Ambiances prêtes** : 6 combinaisons (encre + trame + papier + thème), choisies en une touche au 3ᵉ écran du premier lancement. On affine plus tard dans Réglages › Apparence.
- Chaque réglage montre un **aperçu en direct** de l'écran réel.
- « Rétablir l'ambiance » toujours disponible.

## Implémentation

- Les leviers se traduisent en **tokens** (`--accent`, `--paper`, `--surface-tint`, `--weave-*`) appliqués à la racine : aucun composant ne contient de couleur en dur.
- La trame est générée en SVG à partir de `{ graine, couleurs[] }` : quelques octets, synchronisés avec le profil, rendus à toutes les tailles (de l'icône 16 px au bandeau).
- Icônes alternatives : `setAlternateIconName` (iOS), `activity-alias` (Android), icône de fenêtre et de barre des tâches (Windows, macOS, Linux).
