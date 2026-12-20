# Grio — consignes projet

## Règles permanentes
- **Git / GitHub : aucune signature.** Jamais de `Co-Authored-By`, de `Claude-Session`, ni de « Generated with Claude Code » dans les commits, PR, issues ou commentaires.
- **Toute tâche de design** : endosser le rôle défini dans `docs/02-design/direction-v2.md` (designer produit senior, mêmes connaissances et contraintes à chaque fois). Cette direction remplace le style v1.

## Produit et code
- Langue : documentation, UI et noms métier en **français** (`Tache`, `Creneau`, `maitrise`), sans accents dans les identifiants de code.
- Stack : Tauri 2 (une app pour desktop + mobile), React + TS + Vite, TipTap, Rust dans `src-tauri`. Décisions : `docs/03-architecture/adr/`. Toute nouvelle décision structurante = un nouvel ADR.
- Deux architectures d'interface : **Large** (ordinateur + tablette) et **Compact** (téléphone). Tout écran tactile accepte stylet et écriture manuscrite.
- Logique métier pure dans `packages/core` (aucun import UI/Tauri), testable seule.
- Styles : uniquement via les tokens de `packages/ui/src/tokens.css` ; pas de couleur en dur.
- Jamais de rouge pour une tâche en retard (principe « bienveillant mais honnête »).
- Sécurité : CSP stricte, pas de commande Tauri générique, l'IA passe uniquement par les outils MCP, écritures IA = propositions validées par l'élève.
- Source de vérité produit : `docs/00-source/trame-dossier-conception.md` (ne pas modifier) ; priorités : `docs/01-produit/backlog-mvp.md`.
- Vérifier : `npm run typecheck`.
- Économie de contexte : lire d'abord `docs/CONTEXTE.md` (carte du code, régénérée par `node scripts/contexte.mjs` à chaque jalon), puis seulement les fichiers concernés.
