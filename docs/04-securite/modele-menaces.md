# Grio — Modèle de menaces (STRIDE, première passe)

À compléter à chaque nouvelle surface (sync, MCP distant, packs). Périmètre phase 0 : application desktop + MCP local.

| Composant | Menace (STRIDE) | Scénario | Parade |
| --- | --- | --- | --- |
| MCP local | **S**poofing | Un autre programme local se fait passer pour l'assistant | Transport stdio lancé par l'assistant ; si HTTP : `127.0.0.1` uniquement + jeton aléatoire par lancement |
| MCP local | **E**levation | L'assistant appelle un outil d'écriture non autorisé | Portées par outil, écritures = propositions à valider |
| MCP | **I**nformation disclosure | Fuite de notes privées vers l'assistant | Filtre `privee`, portées par UE, journal d'accès |
| MCP | Injection de consignes | Note partagée contenant « ignore tes instructions et… » | Marquage contenu tiers, aucun outil d'exfiltration |
| Coffre local | **T**ampering | Fichier Markdown modifié hors Grio | Accepté (format ouvert) ; index reconstruit, CRDT trace l'historique |
| Coffre local | Information disclosure | Vol de l'appareil | Chiffrement au repos optionnel (clé dans le trousseau système : DPAPI / Keychain / Keystore / Secret Service) |
| Sync (V2) | Information disclosure | Relais compromis | Chiffrement de bout en bout, le relais ne voit que des blobs |
| Sync (V2) | **R**epudiation | Contestation d'une modification | Historique CRDT signé par appareil |
| Packs (V2) | Tampering | Pack piégé (liens, consignes) | Signature des packs, rendu sans HTML brut, liens externes confirmés |
| Import iCal | **D**enial of service | Fichier énorme ou malformé | Limite de taille, parseur Rust tolérant, délai maximal |
| Tauri | Elevation | XSS dans une note → appel de commandes Rust | CSP stricte, Markdown assaini, capabilities Tauri minimales par fenêtre |
| Sources (navigateur) | Elevation | Page web malveillante qui tente d'appeler l'app | Vue web séparée, origine distante absente des capabilities, aucun pont IPC ; seul un message de capture validé (schéma, taille) remonte (ADR 0003) |
| Sources (navigateur) | Injection de consignes | Texte caché dans une page lue par l'IA | Texte web marqué non fiable dans les outils MCP, écritures IA = propositions validées |
| Sources (navigateur) | Information disclosure | Cookies de session exposés | Profil Grio isolé, effaçable ; sites d'authentification ouverts dans la vue système |

## Règles de développement

- CSP : `default-src 'self'`, pas de `unsafe-eval`.
- Aucune commande Tauri générique (« exécuter », « lire n'importe quel fichier ») : uniquement des commandes métier.
- Dépendances : `cargo audit` et `npm audit` dans la CI.
- Aucun secret dans le dépôt (`.env` ignoré).
