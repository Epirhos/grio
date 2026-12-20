# ADR 0011 — Encre : stockage dans la note et moteur web d'abord

- Statut : accepté (20 déc. 2026). Précise et met à jour l'ADR 0002, qui reste la cible pour les moteurs natifs.
- Contexte : J13. Conception jugée par le panel d'experts (devs, IA, marketing, juriste, étudiant, lycéen, pédagogie, sécurité, UI/UX, prof, parent).

## Décision
1. **Moteur web commun d'abord**, sur toutes les plateformes. PencilKit (iPad) et Jetpack Ink (Android) viendront en V2.
   - Le moteur repose sur les Pointer Events. Il exploite les événements regroupés et prédits quand le navigateur les fournit.
   - La pression n'est prise en compte que si le stylet en donne une vraie. Sinon, l'épaisseur est fixe.
2. **Stockage dans le `.md` de la note**, dans un bloc de code clôturé.
   ```
   ```grio-encre
   {"v":1,"id":"b…","h":420,"papier":"seyes","legende":"…","x":["ids effacés"]}
   {"id":"…","o":"s","c":"ink","e":3,"d":"x,y,p,dx,dy,dp,…"}
   ```
   ```
   - Un trait par ligne, avec un id croissant dans le temps.
   - Les points sont quantifiés au dixième d'unité, avec une pression sur 16 niveaux, et écrits en deltas.
   - La largeur du bloc vaut 1 000 unités logiques, quel que soit l'écran.
   - La note reste un seul fichier. Elle voyage avec le coffre, le transfert `.grio` et la fusion.
3. **Minimisation des données** (avis du juriste) : ni horodatage ni inclinaison par point. Avec la pression, ce serait une signature dynamique, donc une donnée quasi biométrique.
4. **Couleurs** : un nom de token pris dans une liste fermée (`ink`, `subject-*`). L'encre suit le thème : elle est claire en mode sombre.
5. **Sécurité** : lecture stricte d'un bloc.
   - Les ids et les couleurs sont validés par regex.
   - La taille d'une ligne est vérifiée avant `JSON.parse`.
   - Plafonds : 500 000 nombres par bloc, 60 000 par trait, 20 000 traits ; les coordonnées sont bornées.
   - Une ligne invalide est ignorée. Un fichier piégé ne gèle jamais l'app.
   - Le SVG est construit uniquement par attributs, jamais avec `innerHTML`.
6. **Fusion** : si seule l'encre d'une note a changé sur deux appareils, les traits sont réunis : union, moins les traits effacés. Il n'y a pas de copie « (autre version) ». Gommer une partie d'un trait efface l'ancien trait et en crée de nouveaux.
7. **Annuler / rétablir** : le texte du nœud n'est réécrit qu'à la fin d'un geste. La pile est la même que celle du texte, et chaque trait compte comme un pas.
8. **Rendu**
   - Les traits validés sont en SVG : nets à l'impression et à tout zoom.
   - Le trait en cours est dessiné sur un canvas.
   - Le JSON reste dans le document, sans jamais être affiché.
9. **Recherche, cartes, lexique et assistant IA** voient « [écriture manuscrite : légende] », jamais les traits. La légende est du texte brut de 300 caractères au plus. Elle arrive à l'IA dans l'enveloppe des données de l'élève, donc comme une donnée.

## Conséquences
- Hors de Grio, Obsidian ou un éditeur de texte affichent un bloc de code illisible mais inoffensif.
- Chaque trait ajouté réécrit le bloc entier. C'est acceptable jusqu'aux plafonds. Une écriture en ajout seul viendra plus tard.
