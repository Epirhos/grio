# ADR 0007 : cartes dans le Markdown, mémoire dans un journal

- Statut : accepté (J9, 20 déc. 2026)
- Décideurs : équipe Grio, avec l'avis du panel d'experts

## Contexte
M1 demande des cartes de révision tirées des notes et planifiées par répétition espacée. Les notes sont des fichiers Markdown, lisibles hors de Grio (ADR 0005). Il faut décider où ranger le texte d'une carte et son état de mémoire, en tenant compte de trois choses :
- une question peut être retouchée ;
- l'élève peut utiliser plusieurs appareils ;
- le coffre peut être synchronisé par un dossier cloud.

## Décision
1. **Le texte d'une carte reste dans la note.**
   - Une ligne `? Question`, et la réponse sur les lignes qui suivent jusqu'à une ligne vide ou la prochaine `?` ;
   - ou sur une seule ligne : `? Question :: Réponse`.
   - Aucune donnée de révision n'est écrite dans le fichier `.md`.
2. **Id de carte** = `idNote:empreinte(question normalisée)` (FNV-1a). Il est insensible à la casse et aux accents.
3. **La mémoire est un journal en ajout seul** (`journal` dans grio.json).
   - Une entrée par révision : carte, date, note de 1 à 4, durée, texte de la question.
   - L'état FSRS se **recalcule en rejouant** le journal.
   - Fusionner deux appareils revient à réunir les entrées, dédoublonnées par id. Pas de conflit d'écriture sur un état calculé.
4. **Question retouchée** : la carte disparue est rapprochée d'une carte sans historique de la même note, si leur similarité (Dice sur bigrammes) est d'au moins 0,8. Le lien est noté dans `alias` (ancien id → nouvel id), en ajout seul aussi. Le rapprochement est fait à chaque modification dans Grio et vaut aussi pour un fichier retouché hors de Grio.
5. **FSRS-5**, poids par défaut, rétention visée 90 %, calculé en TypeScript pur dans `@grio/core`. Écrit d'après la description publique de l'algorithme, sans dépendance. La bibliothèque de référence `ts-fsrs` (MIT) a servi de point de comparaison.

## Conséquences
- \+ Les notes restent portables : une carte est du texte lisible partout.
- \+ Aucune perte silencieuse : tout l'historique est rejouable, et la fusion entre appareils est triviale.
- \+ Changer d'algorithme, ou personnaliser les poids plus tard, revient à rejouer le journal.
- − Le journal grossit d'environ 120 octets par révision, soit environ 4 Mo pour 100 révisions par jour pendant un an. C'est loin du plafond de 20 Mo de grio.json. Un compactage (instantané + suite) sera prévu au-delà.
- − Le rapprochement par similarité peut se tromper sur des questions très courtes. Il est limité à la même note et à des cartes encore sans historique.
