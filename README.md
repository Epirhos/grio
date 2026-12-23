# Grio

> Le fil qui relie ce que tu apprends, ce que tu dois faire et le temps que tu as.

Logiciel de notes, tâches et agenda **reliés** pour lycéens et étudiants. Local-first, IA qui entraîne au lieu de remplacer, connecteur MCP natif.

**Plateformes** : Windows · macOS · Linux · Android · iOS · tablettes (iPad, Android) — une seule application **Tauri 2** (voir [ADR 0001](docs/03-architecture/adr/0001-stack-multiplateforme.md)).

## Organisation du dépôt

```
grio/
├─ docs/
│  ├─ 00-source/            Dossier de conception d'origine (référence, ne pas modifier)
│  ├─ 01-produit/           Backlog MVP en histoires utilisateur
│  ├─ 02-design/            Design system + 3 maquettes de référence
│  ├─ 03-architecture/      Architecture, modèle de données, connecteur MCP, ADR
│  ├─ 04-securite/          Modèle de menaces STRIDE
│  └─ 05-roadmap/           Phase 0 : jalons J0 → J9
├─ prototype/               Prototype cliquable v2 (Aujourd'hui, notes, planning répétable, révision, activités, lanceur, séance)
├─ apps/grio/              (J1) Application Tauri 2 : UI React + cœur Rust
└─ packages/
   ├─ core/                 Modèle de données + règles métier pures (TS)
   ├─ ui/                   Tokens de design (tokens.css) + composants React
   └─ mcp-server/           Serveur MCP sans état (catalogue d'outils)
```

## Démarrer

```bash
npm install          # installe le workspace
npm run dev:web      # app Grio dans le navigateur (http://localhost:1420)
npm run dev          # app Grio dans sa fenêtre (Tauri)
npm run typecheck    # vérifie packages/core, ui, mcp-server et apps/grio
npm run prototype    # sert la maquette sur http://localhost:3000
```

Ou ouvrir directement `prototype/index.html` et redimensionner la fenêtre : architecture Large (≥ 700 px) ou Compact (< 700 px). `Ctrl K` ouvre le lanceur.

## Où lire quoi

| Besoin | Document |
| --- | --- |
| Vision, marché, idées | [docs/00-source/trame-dossier-conception.md](docs/00-source/trame-dossier-conception.md) |
| Quoi construire en premier | [docs/01-produit/backlog-mvp.md](docs/01-produit/backlog-mvp.md) |
| Couleurs, typo, mises en page | [docs/02-design/design-system.md](docs/02-design/design-system.md) |
| Pourquoi Tauri 2 partout | [docs/03-architecture/adr/0001-stack-multiplateforme.md](docs/03-architecture/adr/0001-stack-multiplateforme.md) |
| Architecture et stockage | [docs/03-architecture/architecture.md](docs/03-architecture/architecture.md) |
| Entités et maîtrise | [docs/03-architecture/modele-donnees.md](docs/03-architecture/modele-donnees.md) |
| Outils MCP | [docs/03-architecture/connecteur-mcp.md](docs/03-architecture/connecteur-mcp.md) |
| Sécurité | [docs/04-securite/modele-menaces.md](docs/04-securite/modele-menaces.md) |
| Prochaines étapes | [docs/05-roadmap/phase-0-prototype.md](docs/05-roadmap/phase-0-prototype.md) |

## Licence

Grio est gratuit à utiliser, mais son code reste la propriété d'Epirhos : pas de copie, de modification ni de redistribution sans accord écrit. Détails dans [LICENSE](LICENSE).
