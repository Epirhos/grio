# Revue simplicité de l'interface (19 déc. 2026)

**Statut : propositions, en attente de validation.** Le design system (`../design-system.md`) et le prototype (`/prototype`) n'ont pas encore été modifiés.

| Planche | Sujet |
| --- | --- |
| 01-diagnostic | 6 problèmes de l'écran actuel |
| 02-principes | 5 règles + navigation 6 → 4 entrées + bouton Ajouter |
| 03-aujourdhui | Accueil téléphone : cours en cours, 3 tâches max, révision en minutes |
| 04-ajouter | Bouton unique, saisie en langage naturel, pastilles modifiables |
| 05-premier-lancement | 3 écrans d'accueil, écrans vides qui guident, compte optionnel |
| 06-mots-et-etapes | Vocabulaire de l'élève + fonctions qui apparaissent au bon moment |
| 07-bureau-tablette | 2 colonnes sur ordinateur, mode cahier sur tablette |

Sources HTML dans `src/` ; régénérer une planche :

```bash
msedge --headless=new --force-device-scale-factor=2 --window-size=540,960 --screenshot=01-diagnostic.png src/01-diagnostic.html
```
