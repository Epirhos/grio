# apps/

## `apps/grio` — l'application (Tauri 2 + React + TypeScript)

Une seule application pour Windows, macOS, Linux, Android et iOS (téléphones et tablettes).

| Dossier | Rôle |
| --- | --- |
| `src/` | Interface React. Logique métier importée de `@grio/core`, styles uniquement via `@grio/ui/tokens.css`. |
| `src/vues/` | Aujourd'hui, Classeur (Cours · Activités), Planning (vues, Répéter), Réviser, Espace, Note |
| `src/etat/` | Magasin local (réducteur React). Sauvegarde : `localStorage` au J1, coffre local au J2. |
| `src-tauri/` | Côté Rust. Aucune commande exposée au J1 ; CSP stricte dans `tauri.conf.json`. |
| `scripts/tauri.mjs` | Point d'entrée de `npm run tauri` : passe par `tauri.ps1` sous Windows. |
| `scripts/tauri.ps1` | Lance la CLI Tauri dans un environnement MSVC complet (Windows). |

### Lancer

```bash
npm install                 # à la racine
npm run dev:web             # interface seule dans le navigateur : http://localhost:1420
npm run dev                 # fenêtre Grio (Tauri)
```

Sous Windows, `npm run dev` passe automatiquement par `scripts/tauri.ps1` (via `scripts/tauri.mjs`) : il choisit une installation Visual Studio qui a les bibliothèques C++. Cela évite les erreurs `LNK1104 msvcrt.lib` ou `vswhom-sys` quand la version la plus récente (ex. VS 18 Insiders) est incomplète.
