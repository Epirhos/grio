# ADR 0001 — Stack multiplateforme : Tauri 2 partout

- **Statut** : accepté (19 déc. 2026)
- **Contexte de décision** : Grio doit tourner sur Windows, macOS, Linux, Android, iOS et tablettes (iPad, Android), avec un vrai mode hors-ligne.

## Contexte

Le dossier de conception (`docs/00-source/trame-dossier-conception.md`, section « Architecture technique ») propose :

- Tauri pour l'ordinateur ;
- React Native (ou natif pour le stylet) pour téléphone et tablette ;
- React + TypeScript + TipTap/ProseMirror pour l'interface et l'éditeur.

Contrainte clé : **l'éditeur est une technologie web** (ProseMirror). Sous React Native, il faudrait l'embarquer dans une WebView, avec un pont de messages entre la WebView et le reste de l'app. On paierait donc deux interfaces (RN + web) pour, au final, afficher du web.

## Options

| Option | Code UI partagé | Desktop | Mobile | Stylet / natif | Poids | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| **A. Tauri 2 sur toutes les plateformes** | ~100 % (React) | Natif (WebView2 / WKWebView / WebKitGTK) | Oui (Android WebView, WKWebView) | Plugins Tauri en Kotlin / Swift | Très léger (~10 Mo) | **Retenu** |
| B. Tauri desktop + React Native mobile | ~60 % (logique seulement) | Oui | Oui, UI native | Excellent | Moyen | Trop coûteux pour une petite équipe |
| C. Electron + Capacitor | ~100 % | Lourd (~150 Mo) | Oui | Plugins Capacitor | Lourd | Moins sûr, plus lourd |
| D. Flutter | 100 % | Oui | Oui | Bon | Moyen | Éditeur riche (LaTeX, ProseMirror) à réécrire : non |

## Décision

**Tauri 2** pour les 5 systèmes, avec :

- **Interface** : React 19 + TypeScript + Vite, éditeur **TipTap** (ProseMirror).
- **Cœur** : Rust (`src-tauri`) — base SQLite, CRDT, chiffrement, serveur MCP local (desktop).
- **Logique métier partagée** en TypeScript dans `packages/core` (modèle de données, règles de planification, répétition espacée), testable sans interface.
- **Responsive** : une seule UI avec 3 mises en page (téléphone / tablette / bureau), voir `docs/02-design/design-system.md`.

## Conséquences

Positives
- Un seul code d'interface ; un correctif = 5 plateformes.
- Binaire léger, surface d'attaque réduite (pas de Node embarqué), système de permissions Tauri (capabilities) aligné avec la posture sécurité du projet.
- Le cœur Rust est un atout portfolio cybersécurité.

Négatives / risques
- **Build iOS impossible depuis Windows** : il faut un Mac (ou un service CI macOS, ex. GitHub Actions `macos-latest`) avec Xcode.
- Rendu dépendant de la WebView du système (WebKitGTK sous Linux plus ancien) → tests visuels sur les 3 moteurs.
- Stylet avancé (V2) : pression/inclinaison accessibles via Pointer Events web ; si insuffisant, plugin natif Swift (PencilKit) / Kotlin.

## Porte de sortie

Si le mobile Tauri se révèle insuffisant (performances de l'éditeur, stylet), `packages/core` et `packages/ui` restent réutilisables dans une coque **Capacitor** sans réécrire l'interface. Critère de réévaluation : fin de la phase 0.
