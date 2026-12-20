# ADR 0003 — Navigateur intégré « Sources »

- Statut : accepté pour l'ordinateur, précisé par l'ADR 0017 (J20)
- Date : 2026-12-19
- Contexte produit : [navigateur.md](../../02-design/navigateur.md), [productivite.md](../../01-produit/productivite.md)

## Contexte

Grio doit afficher des pages web à côté des notes, capturer des extraits avec leur source, annoter au stylet et bloquer des distractions pendant une séance, sur 5 plateformes, sans affaiblir la sécurité de l'app (CSP stricte, pas de commande générique, IA uniquement via MCP).

## Décision

1. **Ordinateur (Windows, macOS, Linux)** : une vue web enfant dans la fenêtre principale (`Window::add_child` de Tauri 2, fonctionnalité `unstable`). Elle n'a **aucune** capacité Tauri : son origine est absente des fichiers `capabilities`. Le côte à côte est géré par l'app, qui positionne et redimensionne la vue.
   - Repli si l'API instable change : une seconde fenêtre `WebviewWindow` ancrée.
2. **iPad, iPhone, Android** : la vue enfant n'est pas garantie sur mobile. Grio utilise un **plugin natif** (`tauri-plugin-sources`) qui ouvre une `WKWebView` ou une `WebView` Android dans une vue native à côté de la vue de l'app, et une vue système (SFSafariViewController, Custom Tabs) pour les sites qui demandent une connexion.
3. **Communication** : la vue web ne parle jamais à l'app. Les captures passent par un script injecté **en lecture seule** (sélection, titre, métadonnées), qui émet un message vers le plugin. Le plugin le valide (taille, schéma) puis le transmet à l'UI.
4. **Mode lecture** : extraction côté Rust ou dans un worker isolé (port de Readability), rendu dans l'UI Grio avec les tokens.
5. **Annotations** : format W3C Web Annotation (`TextQuoteSelector` + `TextPositionSelector`). Les tracés de stylet sont stockés au format pivot de l'ADR 0002, ancrés à la sélection.
6. **Bouclier** : liste de domaines de l'élève, appliquée par le gestionnaire de navigation de la vue web, uniquement pendant une séance.
7. **Raccourci global** : plugin officiel `global-shortcut`, désactivable.

## Conséquences

- Le côte à côte reste natif et rapide sur ordinateur ; sur mobile, il demande un plugin maison, à prototyper dès le jalon J2.
- Le contenu web est isolé et ne peut pas appeler l'app. La surface d'attaque se limite au message de capture validé.
- Le texte web reçu par l'IA est marqué non fiable (voir `docs/04-securite/modele-menaces.md`).

## Sources
- API des vues web de Tauri 2 : [tauri.app](https://tauri.app/reference/javascript/api/namespacewebview/), [docs.rs WebviewBuilder](https://docs.rs/tauri/2.2.0/tauri/webview/struct.WebviewBuilder.html)
