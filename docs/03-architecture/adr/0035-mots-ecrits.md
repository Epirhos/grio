# ADR 0035 — Mots écrits : mesurés pendant un focus, jamais en continu

- Statut : accepté — 20 déc. 2026 (J38)

## Contexte

Backlog A4 : « Je suis mes mots écrits ». Un roman, un mémoire ou une dissertation avancent en mots, pas en heures.
Mesurer toute l'écriture en continu serait de la surveillance ; punir les suppressions découragerait la réécriture.

## Décision

1. **Unité d'objectif « mots »** (par semaine), pour une activité ou un cours (mémoire, dissertation).
2. **Mesure seulement pendant un focus** lié à cet espace (directement ou via sa tâche). Instantané des mots par note
   au début, gardé sur l'appareil : une séance interrompue (fermeture, plantage) se retrouve à la réouverture.
3. **Mots ajoutés** = somme, note par note, de la hausse (jamais négative). Supprimer pour réécrire ne retire rien.
4. **Le texte collé ne compte pas** (copier n'est pas écrire). Aucune proposition IA n'écrit aujourd'hui dans une note ;
   celle qui le fera devra signaler son texte comme collé (`signalerCollage`) pour qu'il ne soit pas compté.
5. **Ne comptent pas** : code, formules, adresses, liens de note, syntaxe Markdown, encre, photos (`compterMots`, pur et testé).
6. **Fin du focus** : « 412 mots dans Roman » ; zéro mot ajouté → « Séance de relecture » (un résultat normal, pas un échec).
7. **Semaine** : « 1 840 / 3 000 mots » dans Activités et la revue ; au-delà de l'objectif, le nombre seul, sans barre qui
   déborde. Jamais de rouge, pas de série, pas de rythme affiché.
8. **Données** : `ecritures` = {id, espace, date, mots}, sans aucun extrait ; synchronisées et transférées (validées).
9. **Compteur** discret dans les notes d'un espace « en mots », désactivable dans Réglages.

## Plus tard

Objectif de longueur totale (« roman 50 000 mots »), historique par mois, mots reconnus dans l'encre.
