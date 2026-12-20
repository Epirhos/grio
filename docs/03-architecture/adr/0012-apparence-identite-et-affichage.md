# ADR 0012 — Apparence : identité transférée, affichage propre à l'appareil

- Statut : accepté (20 déc. 2026)
- Contexte : J14. Conception jugée par le panel d'experts (devs, IA, marketing, juriste, étudiant, lycéen, pédagogie, sécurité, UI/UX, prof, parent).

## Décision
1. **Ce qui ne change jamais** : le logo, le nom, la police d'interface (Inter), la navigation, et le sens des couleurs des états. On personnalise la surface, jamais la structure.
2. **Identité de l'élève** : trame (graine), encre, police des notes, papier par défaut.
   - Elle est **transférée** avec l'archive `.grio`. En cas de conflit, la modification la plus récente l'emporte.
   - À l'import, elle est revalidée par liste fermée, et la graine est bornée.
3. **Affichage** : thème (clair, sombre, automatique) et teinte des surfaces (neutre, chaude, froide). Il est **propre à chaque appareil**, car il dépend de l'écran et de l'éclairage. Il n'est jamais transféré.
4. **Encres** : 8 choix fixes, sans sélecteur libre. Des tests automatiques vérifient :
   - contraste ≥ 4,5:1 pour l'encre sur chaque surface, et pour le texte sur l'encre, avec les 3 teintes, en clair et en sombre ;
   - contraste ≥ 7:1 pour le texte sur les fonds ;
   - aucune encre à moins de 25° de teinte du rouge (principe « jamais de rouge »). Terracotta et Framboise ont été remplacées par Prune et Olive.
5. **Trame** : un sergé généré par une fonction pure de `@grio/core`, de la graine vers le motif, testée pour son déterminisme et sa variété.
   - Elle est rendue en SVG par React, jamais avec `innerHTML`, et masquée aux lecteurs d'écran.
   - Ses couleurs sont dérivées de l'encre, adoucies vers le fond.
6. **Application** : uniquement par variables CSS posées sur la racine (`--accent`, `--bg`, `--surface`, `--police-notes`…).
   - Une copie locale permet d'appliquer l'apparence avant le premier affichage, sans flash clair au lancement en sombre.
   - Le mode automatique suit le système en direct.
7. **Polices des notes** : Literata (lecture longue) et Lexend (« lisibilité accrue », sans allégation médicale).
   - Elles sont embarquées via `@fontsource` : latin et latin-ext, 2 graisses, aucune police distante.
   - Leurs licences (OFL 1.1) sont citées dans Réglages › À propos.
8. **Premiers pas** : les ambiances prêtes sont facultatives, sur le même écran. L'ambiance par défaut est déjà appliquée.
9. **Assistant IA** : aucun outil MCP ne lit ni ne modifie l'apparence.
