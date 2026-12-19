# Évaluation : une interface de moodboard (« style Canva ») dans Grio ?

## Verdict

**Oui à une Planche, non à un Canva.**

Une **planche libre** (surface infinie où l'on pose images, extraits, sources, notes, tracés au stylet et post-its) sert directement l'apprentissage et les activités. Un **éditeur de design** (modèles, mise en page, export d'affiches, typographies) est un autre métier. Grio y perdrait sa simplicité, et il ne battrait pas Canva sur son terrain.

Version : **V2**, après le cœur (notes, planning, révision, Sources).

## Pourquoi une Planche est utile ici

| Usage | Exemple | Lien avec la recherche ou le produit |
| --- | --- | --- |
| Comprendre une notion | Schéma d'une architecture réseau, carte des notions d'un chapitre | Organiser et relier les idées aide à comprendre (cartes conceptuelles) ; les notions de Grio deviennent des nœuds |
| Préparer une soutenance ou un prosit | Plan visuel, captures, citations | Les sources capturées (avec leur référence) se glissent sur la planche |
| Projets créatifs | Moodboard d'une vidéo, d'un dessin, d'un univers d'écriture | Espaces « création » et « écriture » |
| Réseaux sociaux | Identité visuelle d'un compte, idées de publications | Une carte « publication » de la planche devient un élément du calendrier de contenu |
| Travail de groupe | Brainstorm « seul d'abord » puis regroupement sur la planche | Proposition P8 de [productivite.md](productivite.md) |

Le stylet y est roi : on dessine, on entoure, on relie. Le moteur d'encre natif (ADR 0002) est réutilisé tel quel.

## Ce que la Planche n'aura pas (garde-fous de simplicité)

- Pas de modèles de design, pas de banque d'images, pas de dizaines de polices.
- Pas de calques ni d'alignements au pixel.
- Six types d'objets seulement : **image**, **texte**, **post-it**, **source** (lien + citation), **renvoi** (vers une note, une notion, une tâche) et **tracé**. Plus des **flèches** entre objets.
- Export : image PNG/PDF, et Markdown (la liste des objets et des liens), pour rester fidèle au format ouvert.

## Options techniques

| Option | Pour | Contre | Avis |
| --- | --- | --- | --- |
| **tldraw SDK** | Très complet, multijoueur | Licence : usage commercial autorisé **avec filigrane** ; licence Business payante pour l'enlever ; clé de licence obligatoire en production depuis la v4 (2025) | Écarté : dépendance de licence, look imposé |
| **Excalidraw** (MIT) | Libre, éprouvé, léger | Style « dessiné à la main » contraire à la direction v2 ; encre web, pas l'encre native | Possible pour un prototype rapide seulement |
| **Planche maison** sur le moteur d'encre Grio | Même encre que les notes (PencilKit / Ink API), même tokens, objets métier natifs (source, renvoi, notion) | Plus de travail initial | **Recommandé** (ADR à écrire au moment de la V2) |

Stockage : un fichier `.planche.json` dans le coffre (objets, positions, liens), et les tracés au format pivot de l'ADR 0002. Images dans `assets/`. Synchronisé par CRDT comme le reste.

## Risques
- **Dérive de périmètre** : la planche peut devenir un outil de plus à apprendre. Mitigation : elle s'ouvre depuis une note (« Ouvrir en planche ») et n'a pas d'entrée propre dans la navigation.
- **Procrastination décorative** : passer une heure à arranger un moodboard. Mitigation : pas d'outils de mise en forme fine.

## Sources
- Licence tldraw : [tldraw.dev, licence](https://tldraw.dev/legal/tldraw-license), [mise à jour 2025](https://tldraw.dev/blog/license-update-for-the-tldraw-sdk), [clé de licence](https://tldraw.dev/sdk-features/license-key)
