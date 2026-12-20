# ADR 0018 — Rappels bienveillants

- Statut : accepté — 20 déc. 2026 (J21)
- Backlog : C6 (« jamais plus de 2 notifications par jour, aucune pendant une séance »)

## Contexte

Grio n'envoyait aucun rappel. Les élèves oublient les rendus dont le travail n'est pas placé, et la
récupération active avant un cours est très efficace. Mais un rappel mal dosé fait couper les
notifications pour toujours, et un rappel culpabilisant va contre le principe « bienveillant mais honnête ».

## Décision

1. **Logique pure dans le cœur** (`planifierRappels`) ; l'heure locale passe par deux fonctions fournies
   par l'appli (`instant`, `local`), ce qui rend les changements d'heure corrects et testables.
2. **Trois sortes**, activables séparément :
   - *Échéance* : la veille à 18 h, sinon 3 h avant ; si ce moment tombe dans les heures calmes, la veille au
     soir juste avant le calme. Seulement si la tâche est « non planifiée » : créneaux prévus < durée estimée
     (ou aucun créneau sans estimation). Texte : « Demain 18 h : Rendre CER. 2 h prévues, on les place ? »
   - *Avant le cours* : 15 min avant, si la dernière note du cours a des questions ; jamais pendant un créneau.
   - *Le matin* : à l'heure choisie, la journée en une ligne (désactivé par défaut).
3. **Budget** : 2 par jour civil local ; priorité échéance > cours > matin ; rappels à moins de 10 min
   regroupés (un groupe compte pour 1). Rien pendant une séance de focus, rien en heures calmes (21 h – 7 h 30).
4. **Horizon de 36 h**, tout recalculé à chaque changement (2 s), toutes les 15 min, au lancement et au début
   / à la fin d'une séance. Identifiants stables (même objet → même id).
5. **Plateformes** : Android programme via le système (alarme non exacte : sans la permission « alarme exacte »,
   le système choisit une fenêtre proche ; reprogrammées après redémarrage par le plugin). Ordinateur : minuteries
   de Grio, seulement quand Grio est ouvert ou dans la zone de notification — dit clairement dans Réglages.
6. **Consentement** : désactivé par défaut ; proposé une fois après la première tâche datée, avec un aperçu réel ;
   la permission système n'est demandée qu'après « Activer ».
7. **Vie privée** : sur Android, visibilité « privée » (le réglage d'écran verrouillé du téléphone décide) ;
   option « Toujours masquer » (texte « Grio : un rappel »), désactivée par défaut. L'âge déclaré pour
   l'assistant IA n'est **pas** réutilisé (finalité différente).
8. **Action** : seule l'identité de la tâche voyage avec la notification ; vérifiée à l'arrivée, elle ouvre le
   Planning. Sur ordinateur, le clic n'est pas pris en charge par le plugin.
9. **Journal** visible (Réglages › Rappels) : rappels envoyés, programmés, et retenus avec la raison.

## Conséquences

- Plugin `tauri-plugin-notification` (permissions étroites : vérifier, demander, envoyer, annuler, lister,
  canal, écouter l'action).
- Plus tard : « Pas aujourd'hui » / reporter, rappels par cours, heure du matin apprise, bilan hebdomadaire.
