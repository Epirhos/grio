# ADR 0039 — Planche : surface libre d'une note, faite maison

- Statut : accepté — 20 déc. 2026 (J42)
- Suite de : [évaluation de la planche](../../01-produit/evaluation-planche.md) (« oui à une Planche, non à un Canva »)

## Contexte

Backlog A5 : une planche libre pour les schémas et les moodboards. Il y avait deux risques : la dérive de périmètre (un
outil de plus à apprendre) et la procrastination décorative. tldraw a été écarté pour sa licence (filigrane et clé) et
Excalidraw pour son style dessiné à la main.

## Décision

1. **Une planche par note**, ouverte par « Planche » dans la barre de la note, en plein écran. Elle n'a pas d'entrée
   dans la navigation. La note montre un aperçu miniature cliquable au-dessus de ses liens.
2. **Six objets** (texte, post-it, image, source, renvoi, tracé) et des **flèches** accrochées au bord des objets ; les
   flèches suivent les déplacements. 500 objets au plus.
3. **Garde-fous contre la procrastination** : une seule taille de texte, quatre teintes de post-it, aucun réglage de
   police, de calque ou d'alignement.
4. **Saisie** :
   - le stylet dessine sur le vide, même en mode Sélection ;
   - le doigt fait défiler, deux doigts zooment (25 à 400 %) ;
   - Ctrl + molette zoome, la barre d'espace ou le bouton du milieu déplacent la vue ;
   - la gomme est un bouton visible, car le double-tap du stylet n'existe pas sur tout le matériel ;
   - la même géométrie que l'encre des notes sert pour la pression, la simplification et le contour (ADR 0011).
5. **Accessibilité** :
   - chaque objet est focalisable et nommé ;
   - les flèches du clavier le déplacent (Maj : plus loin), Entrée l'écrit, Suppr l'enlève, Ctrl Z annule ;
   - une liste textuelle des éléments et des liens est disponible.
6. **Sources inertes** : l'adresse est gardée en texte (https ou http, 500 caractères au plus), avec la citation et
   l'auteur. Elle n'est jamais chargée ni prévisualisée.
7. **Images** : réencodées à l'import (même chaîne que les photos des notes), ce qui supprime EXIF et GPS. Elles sont
   stockées comme pièces du coffre.
8. **Transformer en note** :
   - textes et post-its sont lus de haut en bas et ajoutés en liste à la fin de la note ;
   - ceux qui commencent par « [ ] », « à faire » ou « todo » sont *proposés* comme tâches, cochées une à une.
9. **Renvois** : ils comptent comme liens de la note, donc la note citée affiche un rétrolien. Les sources restent des
   références à part et ne créent pas de rétrolien.
10. **Export** :
    - PNG, dessiné directement sur un canvas : les crédits des sources sont visibles ;
    - Markdown, avec les idées, les liens, les notes reliées et les sources.
11. **Téléphone** : la planche s'ouvre en lecture, avec zoom et annotation au stylet. L'édition complète se fait sur
    ordinateur et tablette (architecture Large).
12. **Données** :
    - collection `planches` du coffre, d'id égal à celui de la note, synchronisée et validée au transfert ;
    - la validation refuse les URL non http(s), les teintes inconnues et plus de 500 objets ;
    - les tracés sont simplifiés (Ramer-Douglas-Peucker) ;
    - pour l'IA : rien de nouveau, la planche n'est exposée à aucun outil MCP.

## Mesures (exigence du panel)

Mesures prises sur le PC de développement, dans Edge headless en temps réel (protocole DevTools), avec 500 éléments
(post-its, textes, sources, renvois, tracés de 40 points) et 200 flèches :

| Action | Temps |
| --- | --- |
| Ouverture de la planche | 64 à 121 ms |
| Glisser un objet, par image (médiane, p95) | 17 ms, 20 ms |
| Zoom, par image (médiane) | 17 ms |

Une image dure 16,7 ms à 60 Hz : le rendu tient ce rythme à 500 éléments. Objectif retenu : ouverture sous 150 ms et
une image par geste.

## Plus tard

Export PDF, édition complète au téléphone, regroupement en zones, planche générée depuis une note, lecture de la
planche par l'IA (lecture seule, via MCP), synchronisation fine objet par objet (aujourd'hui, en cas de conflit, la
dernière planche enregistrée l'emporte).
