# apps/

## `apps/grio` — l'application (Tauri 2 + React + TypeScript)

Une seule application pour Windows, macOS, Linux, Android et iOS (téléphones et tablettes).

| Dossier | Rôle |
| --- | --- |
| `src/` | Interface React. Logique métier importée de `@grio/core`, styles uniquement via `@grio/ui/tokens.css`. |
| `src/vues/` | Aujourd'hui, Classeur (Cours · Activités), Planning (vues, Répéter), Réviser, Espace, Note |
| `src/etat/` | Magasin local (réducteur React). Sauvegarde : `localStorage` au J1, coffre local au J2. |
| `src-tauri/` | Côté Rust. Aucune commande exposée au J1 ; CSP stricte dans `tauri.conf.json`. |
| `scripts/tauri.ps1` | Lance la CLI Tauri dans un environnement MSVC complet (Windows). |

### Lancer

```bash
npm install                 # à la racine
npm run dev:web             # interface seule dans le navigateur : http://localhost:1420
npm run dev                 # fenêtre Grio (Tauri)
```

Sous Windows, si la compilation Rust échoue avec `LNK1104 msvcrt.lib` (installation Visual Studio sans bibliothèques C++) :

```powershell
powershell -ExecutionPolicy Bypass -File apps/grio/scripts/tauri.ps1 dev
```
