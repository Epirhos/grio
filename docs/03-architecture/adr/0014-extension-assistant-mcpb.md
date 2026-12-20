# ADR 0014 — Brancher l'assistant en un clic (extension MCPB)

- Statut : accepté (20 déc. 2026)
- Contexte : J16. Avant, il fallait installer Node.js puis coller un JSON dans la configuration de Claude Desktop. Conception jugée par le panel d'experts.

## Décision
1. **Extension figée** `grio.mcpb` : un zip contenant `manifest.json` (MCPB 0.3, validé par l'outil officiel), l'icône et le serveur en un seul fichier groupé, sans module natif.
   - Elle est construite avec le serveur (`packages/mcp-server/scripts/mcpb.mjs`), avec des dates fixes : même contenu, mêmes octets.
   - Elle ne contient **aucune donnée propre au poste**. Le serveur trouve le coffre dans le dossier de données de Grio et relit à chaque appel les réglages (interrupteur, cours, mode examen).
2. **Deux commandes natives sans argument** : `installer_extension_ia` ouvre l'extension avec l'application associée, et Claude Desktop demande sa propre confirmation ; `montrer_extension_ia` la montre dans l'explorateur.
   - Chemin fixe dans le cache de Grio, extension `.mcpb` vérifiée.
   - Le front ne choisit ni chemin ni programme.
3. **Premier contact** : le serveur écrit sa version dans chaque entrée du journal. Grio relit le journal toutes les 3 s après l'installation : « En attente du premier contact », puis « Branché ». Si la version diffère, Grio propose « Mettre à jour l'extension ».
4. **Garde-fous** :
   - l'extension n'est proposée qu'après l'activation (écran d'information existant) ;
   - une case à cocher rappelle l'âge minimum de l'assistant (Claude : 18 ans) ;
   - libellé neutre « Assistant de bureau (Claude Desktop) », sans logo ;
   - une aide « Retirer l'extension » est fournie ;
   - les contenus restent balisés comme données non fiables ;
   - un coffre d'un format inconnu est refusé net.
5. **Liens d'emploi du temps** (ADR 0013) : retirés avant toute lecture par le serveur. Un test le vérifie.

## Limites et plus tard
- **Extension non signée** : la signature se fera en intégration continue quand le dépôt distant existera.
- Compatibilité par plage de versions.
- Autres clients MCP en un clic.
- Révélation progressive des réponses (indices d'abord).
