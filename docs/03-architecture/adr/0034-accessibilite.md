# ADR 0034 — Accessibilité : niveau AA vérifié à chaque version

- Statut : accepté — 20 déc. 2026 (J37)

## Contexte

L'audit a montré que le gris tertiaire (statuts, aides, « Privée par défaut… ») n'atteignait que 2,5:1 sur blanc
(3,0:1 en sombre), sous le seuil WCAG AA de 4,5:1. Les cibles tactiles faisaient 40 px ; quelques champs sans cadre
n'avaient pas d'indicateur de focus ; des raccourcis clavier étaient estompés par `opacity`. L'Acte européen
d'accessibilité s'applique depuis juin 2025.

## Décision

1. **Gris** : clair `text-2` #5a5a55, `text-3` #6b6b66 ; sombre `text-2` #b4b4af, `text-3` #9a9a95. Plus de texte estompé
   par `opacity` (sauf boutons désactivés, exemptés). La hiérarchie passe par la taille et la graisse.
2. **Test automatique** (`contraste.test.mjs`) : chaque texte (`text`, `text-2`, `text-3`, `accent`) ≥ 4,5:1 sur fond, surface,
   survol, sélection et les 12 teintes de cours, en clair et en sombre ; texte courant ≥ 7:1 ; accent ≥ 3:1 (focus).
3. **Focus** : soulignement accent 2 px sur les champs sans cadre ; placeholders en `text-3` conforme.
4. **Cibles** : 44 px au doigt (boutons, puces, segments, boutons icônes).
5. **Système** : `prefers-contrast: more` (gris plus sombres, séparateurs visibles) et `forced-colors` (contours système).
6. **Audit des écrans** (E2E) : boutons sans nom, champs sans libellé, images sans alt, ids en double, rôles sans état, sur
   les écrans principaux en Large et en Compact — aucun problème trouvé ; un témoin vérifie que l'audit détecte bien.
7. **Déclaration** courte dans Réglages · À propos : niveau visé, ce qui est fait, limites connues.

## Plus tard

Alternative lecteur d'écran au contenu manuscrit, vérification TalkBack et VoiceOver sur appareil, audit RGAA externe,
réglage « Contraste élevé » propre à Grio si les retours le demandent.
