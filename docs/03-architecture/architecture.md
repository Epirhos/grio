# Grio — Architecture

Décision de stack : voir [ADR 0001](adr/0001-stack-multiplateforme.md).

## 1. Vue d'ensemble

```
┌──────────────────────────── Appareil de l'élève ────────────────────────────┐
│                                                                              │
│  Interface React (apps/grio/src)  ── utilise ──>  packages/ui, packages/core │
│        │  invoke() / events                                                  │
│        ▼                                                                     │
│  Cœur Rust (apps/grio/src-tauri)                                            │
│   ├─ stockage   : SQLite (index, requêtes) + fichiers Markdown/JSON (vérité)  │
│   ├─ sync       : CRDT (Yjs via y-crdt / yrs) + chiffrement (XChaCha20)       │
│   ├─ recherche  : FTS5 (plein texte) + embeddings locaux (V2)                 │
│   └─ mcp-local  : serveur MCP (desktop uniquement, stdio / HTTP localhost)    │
│                                                                              │
└───────────────┬──────────────────────────────────────────────┬───────────────┘
                │ blobs chiffrés                               │ MCP
                ▼                                              ▼
      Relais de synchronisation (V2, Grio+)       Assistants IA (Claude, ChatGPT…)
      ne voit que des données chiffrées            → MCP distant OAuth (V2)
```

Règle d'or : **les assistants IA ne touchent jamais la base directement**, uniquement les outils MCP.

## 2. Organisation du dépôt (monorepo npm workspaces)

| Dossier | Contenu | Langage |
| --- | --- | --- |
| `apps/grio` | Application Tauri 2 (desktop + mobile) : UI React + `src-tauri` | TS + Rust |
| `packages/core` | Modèle de données, règles métier pures (planification, répétition espacée, parsing langage naturel), sans dépendance à l'UI | TS |
| `packages/ui` | Tokens de design, composants React réutilisables | TS + CSS |
| `packages/mcp-server` | Serveur MCP sans état (SDK officiel TS), réutilisé en local et en distant | TS |
| `prototype` | Maquette HTML statique (validation visuelle) | HTML/CSS |
| `docs` | Conception, design, architecture, sécurité, roadmap | Markdown |

Pourquoi `core` est séparé : la logique (ex. « placer 3 h de révision dans le temps libre de la semaine ») doit être testée unitairement sans lancer une fenêtre, et réutilisée par le serveur MCP.

## 3. Stockage local-first

- **Vérité** : un dossier « coffre » lisible sans Grio (principe « aucune captivité ») :
  ```
  Grio/
    notes/<cursus>/<ue>/<slug>.md      # Markdown + en-tête YAML (id, notions, séance, dates)
    taches.json
    agenda/sources.json, creneaux.json
    lexique.json
    memoire/cartes.json, revisions.json
    .grio/index.sqlite               # index reconstructible (FTS, liens, embeddings)
  ```
- **SQLite** = index et cache, reconstructible à partir des fichiers.
- Mobile : le coffre vit dans le dossier privé de l'app (export / partage via la feuille système).

## 4. Synchronisation (V2)

- Chaque document = un document CRDT (Yjs). Fusion hors-ligne sans conflit.
- Clé générée sur l'appareil, jamais envoyée ; appairage d'appareils par QR code.
- Le relais stocke `{doc_id, version, blob chiffré}`, rien d'autre.

## 5. Capture contextuelle (MVP)

1. L'élève appuie sur **Capturer**.
2. `core.contexte.maintenant()` lit les créneaux : un cours est-il en cours (± 15 min) ?
3. Si oui : la note est pré-rattachée au cours, à la séance et aux notions de la séance.
4. Sinon : la note va dans « À trier », et Grio propose un classement plus tard.

## 6. Plateformes : spécificités

| Plateforme | WebView | Particularités |
| --- | --- | --- |
| Windows 10/11 | WebView2 | Installeur MSI/NSIS, MCP local |
| macOS | WKWebView | Signature + notarisation Apple, MCP local |
| Linux | WebKitGTK | AppImage / .deb / Flatpak, MCP local |
| Android (téléphone + tablette) | Android System WebView | APK/AAB, pas de MCP local (distant uniquement) |
| iOS / iPadOS | WKWebView | **Build depuis un Mac** (Xcode), TestFlight, pas de MCP local |

## 7. Prérequis de développement

| Outil | Version | Statut sur ce poste |
| --- | --- | --- |
| Node.js | ≥ 22 | ✅ v24 |
| npm | ≥ 10 | ✅ 11 |
| Rust / cargo | stable | ✅ 1.99 |
| WebView2 | — | ✅ intégré à Windows 11 |
| Visual Studio Build Tools (C++) | 2022+ | à vérifier |
| Android Studio + SDK + NDK | récent | à installer (phase 0, étape mobile) |
| Mac + Xcode | — | requis pour iOS (ou CI macOS) |
