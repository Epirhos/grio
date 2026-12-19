# Stylet : les habitudes iPad comme standard

Rôle : designer produit senior (voir `direction-v2.md` §0). Complète `direction-v2.md` §4.

Principe : **un utilisateur d'iPad ne doit rien réapprendre.** Ce qu'il fait dans Notes, GoodNotes ou Notability fonctionne pareil dans Grio. Sur Android et Windows, on reproduit les mêmes gestes avec les équivalents du système.

## Fonctions familières

| Habitude iPad | Ce que fait l'utilisateur | Grio | Comment sur iPad | Version |
| --- | --- | --- | --- | --- |
| **Palette d'outils** | Stylo, feutre, crayon, plume, gomme, lasso, règle, couleurs ; palette réductible et déplaçable | ✅ | `PKToolPicker` (palette système) | MVP |
| **Gomme pixel / objet** | Gommer une partie ou un trait entier | ✅ | `PKEraserTool` | MVP |
| **Double-tap** (Pencil 2, Pro) | Passer à la gomme, à l'outil précédent ou à la palette, selon le réglage système | ✅ respecte le réglage | `UIPencilInteraction.preferredTapAction` | MVP |
| **Pression et inclinaison** | Traits plus épais, ombrage au crayon | ✅ | `PKCanvasView` | MVP |
| **Rejet de la paume / « Stylet uniquement »** | Poser la main sans tracer | ✅ | `drawingPolicy = .pencilOnly` si stylet détecté | MVP |
| **Lasso** | Entourer → déplacer, redimensionner, recolorer, copier | ✅ + actions Grio (texte, notion, carte) | `PKLassoTool` + menu Grio | MVP |
| **Scribble** | Écrire à la main dans n'importe quel champ de texte | ✅ | Natif dans WKWebView | MVP |
| **Gestes Scribble** | Rayer pour effacer, entourer pour sélectionner, trait vertical pour joindre ou séparer, appui long pour insérer un espace | ✅ dans les champs | Natif | MVP |
| **Annuler / rétablir** | Toucher à 2 doigts / 3 doigts ; balayer à 3 doigts | ✅ | Reconnaisseurs de gestes | MVP |
| **Forme parfaite** | Tracer un cercle, une flèche, un rectangle et maintenir → forme nette | ✅ | Reconnaissance de formes Grio (PencilKit ne l'expose pas) | V2 |
| **Survol** (iPad M2 et suivants) | Voir l'aperçu de l'outil avant de toucher l'écran | ✅ | `UIHoverGestureRecognizer`, `UIPencilHoverPose` | V2 |
| **Pression du Pencil Pro** (squeeze) | Ouvrir la palette à la pointe du stylet | ✅ respecte le réglage système | `UIPencilInteraction` squeeze + `PKToolPicker` | V2 |
| **Rotation du Pencil Pro** (barrel roll) | Orienter la plume et le feutre | ✅ | `PKContentVersion` 3 | V2 |
| **Retour haptique** (Pencil Pro) | Petit clic au changement d'outil ou à l'aimantation | ✅ | Feedback système | V2 |
| **Recherche dans l'écriture** | Retrouver un mot écrit à la main | ✅ | Reconnaissance sur l'appareil (Vision) | V2 |
| **Calcul manuscrit** (type Math Notes) | Écrire `2x + 3 = 11` puis `x =` → résultat écrit | ✅ adapté aux maths du cursus | Reconnaissance + évaluateur Grio (API Apple non publique) | V3 |
| **Écriture lissée** (type Smart Script) | Écriture redressée, collage dans sa propre écriture | Partiel : redressement des lignes | Pas d'API publique connue : à surveiller | V3 |
| **Note rapide depuis l'écran verrouillé** | Toucher l'écran verrouillé avec le stylet → noter | ✅ via commande du Centre de contrôle, widget d'écran verrouillé et Raccourcis | App Intents, Controls (iPadOS 18) | V2 |
| **Papiers** | Ligné, quadrillé, pointillé, modèles | ✅ + Seyès | Fond de page Grio | MVP |
| **Fenêtre de zoom** (GoodNotes) | Écrire petit dans une loupe | ✅ | Composant Grio | V2 |
| **Pointeur laser** (GoodNotes) | Présenter en soutenance | ✅ | Calque éphémère | V3 |
| **Audio synchronisé** (Notability) | Réécouter le cours au moment d'un trait | ✅ avec accord de l'enseignant | Horodatage des traits | V2 |
| **Écran partagé avec un PDF** | Notes à côté du support | ✅ | Split View, Stage Manager, multifenêtre | V2 |

## Règles de respect du système

- Les réglages système de l'utilisateur gagnent toujours : action du double-tap, action du squeeze, « Stylet uniquement ».
- Si l'utilisateur a associé le squeeze à un raccourci, Grio ne reçoit pas l'événement : c'est normal, on ne contourne pas.
- La palette Grio n'ajoute que ce qui manque à la palette système (papier, insertion de formule, photo) : on ne remplace pas la palette Apple.

## Équivalents sur les autres plateformes

| Geste iPad | Android (S Pen, stylets USI) | Windows (Surface Pen, stylets Windows Ink) |
| --- | --- | --- |
| Palette d'outils | Palette Grio, même disposition | Palette Grio, même disposition |
| Double-tap | Bouton latéral du S Pen → gomme | Bouton latéral → gomme ; gomme au dos du stylet |
| Squeeze | Appui long sur le bouton latéral → palette à la pointe | Clic sur le bouton supérieur → palette |
| Survol | Survol S Pen (Air View) | Survol Windows Ink |
| Scribble | Écriture manuscrite dans les champs (Android 14 et suivants) | Panneau d'écriture Windows Ink |
| Encre basse latence | Jetpack Ink API, prédiction de mouvement | Pointer Events dans WebView2 |

## Sources

- [Apple — Handling squeezes from Apple Pencil](https://developer.apple.com/documentation/applepencil/handling-squeezes-from-apple-pencil.md)
- [Apple — UIPencilInteraction](https://developer.apple.com/documentation/uikit/uipencilinteraction.md)
- [WWDC24 — Squeeze the most out of Apple Pencil](https://developer.apple.com/wwdc24/10214)
- [Apple — iPadOS 18, Math Notes et Smart Script](https://www.apple.com/newsroom/2024/06/ipados-18-introduces-powerful-intelligence-features-and-apps-for-apple-pencil/)
- [MacStories — Smart Script](https://www.macstories.net/stories/ipados-18s-smart-script-a-promising-start-but-dont-toss-your-keyboard-out-yet/)
