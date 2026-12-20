# ADR 0033 — Partager vers Grio (Android)

- Statut : accepté — 20 déc. 2026 (J36)
- Backlog : parité téléphone (Sources et capture sont sur ordinateur)

## Contexte

Sur téléphone, l'élève trouve un lien (Chrome, YouTube) ou un passage dans une autre appli et veut le garder dans Grio
sans copier-coller. Sources et la capture globale n'existent que sur ordinateur.

## Décision

1. **Grio dans le menu Partager** : `intent-filter` `ACTION_SEND` `text/plain` sur l'activité (`singleTask`). Ni images
   ni fichiers pour l'instant.
2. **Plugin intégré `partage`** (Kotlin) : lit seulement `EXTRA_TEXT` et `EXTRA_SUBJECT`, borne (20 001 caractères, 300
   pour le sujet), garde le dernier partage en mémoire, le donne une fois au front (`plugin:partage|lire`, permission
   `partage:allow-lire`) puis l'oublie ; l'intent de lancement est consommé (une rotation ne le relit pas) ;
   `onNewIntent` couvre un partage pendant que Grio est ouvert. Le front relit au retour au premier plan.
3. **Texte neutralisé** (`lirePartage`, cœur pur, testé) : lien http(s) seul (javascript:, intent:, file:, content:
   refusés), contrôles et bidi retirés, aucune syntaxe active, coupe signalée au-delà de 20 000 caractères. Un lien devient
   « > Source : [titre](lien) — partagé le … » ; **le lien n'est jamais ouvert ni téléchargé**.
4. **Feuille « Ajouter à Grio »** (bas d'écran sur téléphone) : Note (défaut) · À une note (5 récentes, « Annuler ») ·
   Tâche (saisie rapide pré-remplie, à vérifier). Dernier choix retenu. Le cours probable est proposé, jamais imposé.
5. **Note privée par défaut**, badge « Contenu tiers » si c'est un lien : jamais transmise à l'IA sans geste de l'élève.

## Plus tard

Images et PDF partagés (avec retrait EXIF, réutilisant la photo du tableau), glisser-déposer sur ordinateur, titre de la
page sur demande explicite, partage de plusieurs éléments, iOS (extension de partage).
