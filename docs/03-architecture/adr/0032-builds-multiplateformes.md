# ADR 0032 — Builds Linux, macOS et iOS par intégration continue

- Statut : accepté — 20 déc. 2026 (J35)
- Backlog : X3

## Contexte

Grio doit tourner sur Windows, macOS, Linux, Android, iOS et tablette. Le poste de développement (Windows, peu de mémoire)
construit Windows et Android ; macOS et iOS exigent un Mac, Linux un système Linux avec WebKitGTK.

## Décision

1. Un workflow GitHub Actions `.github/workflows/builds.yml`, actif dès que le dépôt distant existera :
   - `verifier` : `npm test` + `npm run typecheck` ;
   - `bureau` (Linux 22.04, macOS 14 universel, Windows 2022) : `cargo test`, puis `tauri build` ; paquets joints au run
     14 jours (`.deb`, `.AppImage`, `.rpm`, `.dmg`, `.exe`, `.msi`) ;
   - `ios` (à la demande) : build simulateur non signé.
2. **Sécurité** : `permissions: contents: read`, aucun secret, pas de `pull_request_target`, pas de signature ni de
   publication. Signer (Apple, Windows) viendra avec un ADR dédié et des secrets d'environnement protégés.
3. Le code natif est déjà isolé par plateforme (`cfg(windows)` pour l'OCR, `cfg(desktop)` / `cfg(mobile)`, ouverture de
   fichiers par `explorer` / `open` / `xdg-open`).

## Limites

Non exécuté tant que le dépôt distant n'existe pas. L'OCR du tableau sur macOS (Vision) et Linux (Tesseract) reste à faire :
ces plateformes affichent la photo sans texte reconnu.

## Plus tard

Épingler les actions par empreinte, signature et notarisation, publication des versions, build Android en CI.
