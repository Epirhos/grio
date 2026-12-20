# ADR 0010 — Lexique vivant : syntaxe « Terme := définition »

- Statut : accepté (20 déc. 2026)
- Contexte : J12, fonction N5. Conception jugée par le panel d'experts (devs, IA, marketing, juriste, étudiant, lycéen, pédagogie, prof, parent).

## Contexte
Un élève définit un terme une fois. Grio doit ensuite souligner ce terme dans toutes ses notes et afficher la définition au survol. La définition doit rester du Markdown lisible hors de Grio (ADR 0005).

## Décision
1. **Syntaxe** : une ligne `Terme := définition`.
   - « :: » a été écarté. Grio l'utilise déjà pour les cartes (`? Q :: R`, ADR 0007), et Obsidian l'utilise pour les champs Dataview (`Clé:: valeur`). Un coffre importé de là-bas aurait donc rempli le lexique de faux termes.
   - « := » se lit « est défini par ». Une ligne qui commence par « ? » reste une carte.
2. **Ce qui compte comme terme** : 1 à 5 mots, au plus 60 caractères. Le gras et les puces autour sont ignorés.
3. **Soulignement**
   - Il porte sur le mot entier, sans tenir compte de la casse ni des accents, et accepte le pluriel simple (s, x).
   - Quand deux termes se chevauchent, le plus long l'emporte.
   - Seuls sont soulignés les termes de 4 lettres ou plus et les sigles de 2 à 3 majuscules. « loi » ou « air » soulignés partout seraient du bruit.
   - Rien n'est souligné dans la note qui définit le terme, ni sur les lignes de carte ou de définition, ni dans le code.
   - « Ne plus souligner ce terme » est réglé par appareil et peut être annulé depuis l'écran Lexique.
4. **Rendu** : des décorations ProseMirror. Le Markdown de la note n'est jamais modifié.
5. **Index** : `IndexLexique` dans `@grio/core`. Il ne relit que les notes modifiées. L'ensemble des termes n'est recalculé que si une définition change. Une frappe sur 2 000 notes prend moins de 50 ms, et un test le vérifie.
6. **Ouverture de la bulle**
   - Souris : survol (350 ms).
   - Doigt : appui.
   - Stylet : **appui long seulement**, pour qu'écrire sur un terme n'ouvre jamais la bulle.
7. **Deux définitions différentes** d'un même terme : les deux sont affichées (« 2 définitions »), chacune avec sa note. Choisir une définition de référence viendra plus tard.

## Conséquences
- Les définitions voyagent avec les notes : coffre, transfert `.grio` et assistant IA.
- Les termes masqués restent propres à l'appareil : ils ne sont pas transférés.
