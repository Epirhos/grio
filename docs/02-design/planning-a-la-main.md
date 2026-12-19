# Le Planning à la main (J6)

Sans fichier `.ics`, l'élève saisit son emploi du temps lui-même. Le Planning doit donc se modifier comme un document : **copier, coller, déplacer, annuler**.

## Les gestes
| Action | Clavier | Souris / stylet | Doigt | Sans glisser (WCAG 2.5.7) |
| --- | --- | --- | --- | --- |
| Sélectionner | — | clic | toucher | « Toute la semaine » |
| Copier | `Ctrl C` | « Copier » dans la barre de sélection | idem | idem |
| Coller sur la semaine affichée | `Ctrl V` | « Coller sur cette semaine » | idem (ordinateur et tablette) | idem |
| Coller sur un jour | — | toucher l'en-tête du jour (en mode collage) | idem | idem |
| Déplacer | flèches ← → (jour), ↑ ↓ (15 min) | glisser, aimanté au quart d'heure | appui long 350 ms, puis glisser | boutons flèches de la barre |
| Changer la durée | — | tirer la poignée du bas (créneau sélectionné) | idem (pas sur téléphone) | — |
| Supprimer | `Suppr` | « Supprimer » | idem | idem |
| Annuler / rétablir | `Ctrl Z` / `Ctrl Y` ou `Ctrl Maj Z` | « Annuler » dans le message | idem | idem |

## Règles
- **Presse-papier interne à Grio** : l'emploi du temps ne passe jamais par le presse-papier du système. Dans un champ texte, `Ctrl C` et `Ctrl V` gardent leur sens habituel.
- **Mode collage visible** : après « Copier », un bandeau s'affiche et les en-têtes de jour sont encadrés. Toucher un en-tête ne colle **que** dans ce mode. `Échap` ou ✕ en sortent.
- **Coller sur un jour** : le premier jour copié tombe sur le jour touché, et les écarts entre jours sont gardés (copier lundi et mercredi, puis toucher jeudi, colle sur jeudi et samedi).
- **Une copie est un créneau simple** : nouvel identifiant, hors de toute série, source « manuel » (un réimport `.ics` ne la touche pas). Si l'original faisait partie d'une série, le message dit « en séance unique » et propose **Répéter…**.
- **Déplacer une occurrence la sort de sa série** : le message le dit (« sorti de la série »), sans demander de confirmation. « Annuler » revient en arrière.
- **Chevauchements** : autorisés, jamais bloquants, jamais en rouge.
  - Les créneaux qui se chevauchent se placent côte à côte, pour que rien ne soit caché.
  - Ils ont un contour pointillé neutre.
  - Un compteur discret ne porte que sur la semaine affichée.
- **Un seul historique** (`Changement` dans `@grio/core`, appliquer et inverser) : coller, déplacer, redimensionner, supprimer, répéter, placer une tâche, ajouter un créneau. 20 niveaux, en mémoire, **le temps de rester sur le Planning** (dit dans l'info-bulle d'« Annuler »). Les propositions de l'IA passeront par le même chemin.
- **Téléphone** : copier et coller par jour seulement ; pas de redimensionnement au doigt.

Conception jugée par le panel d'experts (dev, IA, marketing, juriste, étudiant, lycéen, pédagogie, prof, parent). Ses 9 changements obligatoires sont appliqués. Reportés : « Dupliquer la semaine vers… » avec choix des semaines (une sur deux pour l'alternance), déplacer ou modifier toute une série.
