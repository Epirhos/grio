# Phase 0 — Prototype personnel (S1 2027)

Objectif : un Grio que **tu utilises toi-même** chaque jour à CESI.
Critère de passage à la phase 1 : **4 semaines d'usage quotidien** avec notes, emploi du temps importé et révisions.

## Jalons

| # | Jalon | Contenu | Backlog | Fait quand |
| --- | --- | --- | --- | --- |
| J0 | Préparation | Dossier organisé, design system, ADR, prototype HTML | — | ✅ 19 déc. 2026 |
| J1 | Squelette | App Tauri 2, tokens, coquille Large/Compact, Aujourd'hui, Classeur (Cours · Activités), Planning (vues, Répéter, créneaux), Réviser (questions « ? »), notes en texte brut | X3, C1, C1b | ✅ 19 déc. 2026 (fenêtre Windows à valider sur ta machine) |
| J2 | Coffre + notes | Coffre Markdown, éditeur TipTap (LaTeX, code, tableaux), liste des notes | N1, N2, X5 | Notes écrites et relues après redémarrage · **fait le 19 déc. 2026** (ADR 0005). LaTeX et tableaux reportés |
| J3 | Agenda | Import `.ics` (export CESI / Moodle), vue semaine (réf. 01) et frise du jour (réf. 02) | T1, T2 | Ton vrai emploi du temps affiché · **import de fichier fait le 19 déc. 2026** ; à valider avec ton export réel ; abonnement par URL à venir |
| J4 | Capture contextuelle | Note rattachée au créneau courant, arborescence cursus | N3 | Note prise en cours → bien rangée |
| J5 | Tâches (saisie en une ligne et placement : avancés, faits le 19 déc.) | Arbre de tâches, échéances, % ; saisie naturelle simple | K1, K2, K3 | Tes CER suivis dans Grio |
| J6 | Mémoire | Cartes + FSRS + file du jour | M1 | 1 révision par jour pendant 1 semaine |
| J7 | MCP lecture | Serveur MCP local branché sur Claude Desktop | X1 | « Qu'ai-je à rendre cette semaine ? » répond juste |
| J8 | Mobile | Build Android (téléphone + tablette), puis iOS via Mac/CI | X3 | Grio sur ton téléphone |
| J9 | Lexique, focus, reformule | N4, N5, X2, M2 | — | MVP complet |

## Prochaine action concrète (J1)

```bash
# depuis la racine du dépôt
npm install
npm create tauri-app@latest apps/grio -- --template react-ts --manager npm
# puis brancher packages/ui (tokens) et packages/core dans apps/grio
npm run tauri dev -w apps/grio
```

Vérifier avant : Visual Studio Build Tools (charge de travail « Développement Desktop C++ »).
