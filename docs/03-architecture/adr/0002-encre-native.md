# ADR 0002 — Encre : moteur natif par plateforme

- **Statut** : proposé (19 déc. 2026)
- **Lié à** : ADR 0001 (Tauri 2), `docs/02-design/stylet-ipad.md`

## Contexte

L'exigence est que les utilisateurs d'iPad retrouvent leurs habitudes : palette système, double-tap, squeeze, survol, rotation du Pencil Pro. Un moteur d'encre écrit en web (canvas + Pointer Events) ne donne accès ni à la palette Apple, ni au squeeze, ni à la rotation du stylet, et sa latence reste supérieure à celle de PencilKit.

## Décision

Le **bloc d'encre** est rendu par le moteur natif de chaque plateforme, intégré via un plugin Tauri. Le reste de la note (texte, formules, images) reste dans l'éditeur web TipTap.

| Plateforme | Moteur |
| --- | --- |
| iPadOS / iOS | **PencilKit** (`PKCanvasView`, `PKToolPicker`), plugin Swift |
| Android | **Jetpack Ink API**, plugin Kotlin |
| Windows, macOS, Linux | Moteur web (canvas + Pointer Events) |

**Format pivot** commun stocké dans le coffre : traits vectoriels JSON `{ outil, couleur, épaisseur, points: [x, y, pression, inclinaison, azimut, roulis, t] }`. Chaque moteur lit et écrit ce format ; `PKDrawing` n'est qu'un cache local sur iPad.

## Conséquences

- ✅ Habitudes iPad respectées sans réimplémentation, latence minimale.
- ✅ Format ouvert préservé : une note écrite sur iPad s'affiche sur Windows et inversement.
- ⚠️ Trois intégrations à maintenir ; la conversion PKDrawing ↔ format pivot doit être testée trait à trait (perte possible des encres spécifiques comme l'aquarelle : repli sur le feutre).
- ⚠️ Le bloc natif se superpose à la WebView : synchronisation du défilement et du zoom à soigner (prototype dédié au jalon J8).
