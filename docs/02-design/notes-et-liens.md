# Toutes les notes et leurs liens (J7)

Objectif : **retrouver une note et voir ce qui y renvoie, en un écran.**

## Où
- **Ordinateur et tablette** : entrée « Notes » dans la barre latérale.
- **Téléphone** : pas de 5e onglet. « Notes » est un intercalaire du Classeur (Cours · Activités · Notes).
- **Partout** : `Ctrl K` ouvre « Retrouver une note ». Jamais `Ctrl P`, qui lance l'impression dans la webview.

## Écran Notes
- **Recherche instantanée** :
  - sans accents ni casse, et tous les mots doivent apparaître ;
  - les titres passent d'abord, puis la fraîcheur départage ;
  - l'extrait est pris dans le texte d'origine, avec le mot cherché mis en évidence.
- **Filtres** : Toutes, chaque cours, « À ranger ».
- **Sans recherche** : groupes « Aujourd'hui / Cette semaine / Plus tôt ».
- **Lignes sobres** : titre, cours, date et extrait, sans compteur de liens (jugé bruyant par le panel).
- **Carte des liens**, demandée explicitement par l'utilisateur, en mode secondaire :
  - n'apparaissent que les notes reliées ;
  - la couleur du point est celle du cours ;
  - toucher une note la met en évidence avec ses voisines ; double toucher ou Entrée l'ouvre ;
  - la même information existe en liste (« Les n liens en liste »), car la couleur ne suffit pas ;
  - carte vide : un message honnête dit comment créer un lien ;
  - la disposition est déterministe (même graphe, même carte) et ne se recalcule que si les liens changent.

## Créer un lien
- **« Lier »** (barre de la note, utilisable au stylet et au doigt) : la sélection devient un lien. Sans sélection, le lien s'insère au curseur.
- **`[[`** : raccourci clavier, il ouvre le même choix de note à l'endroit du curseur.
- **Créer la note « … »** : si aucune note ne correspond, elle est créée dans le même cours et liée tout de suite.
- **Affichage** : une pastille bleue avec le titre actuel de la note visée. Note supprimée : pastille grise barrée, jamais rouge ; la toucher recrée la note.
- **Format** : `[[id|Titre]]` (ADR 0006). Le libellé vient de l'id, et le texte après `|` sert de repli.

## Dans chaque note
- **Renvoient ici · n** : les notes qui pointent vers celle-ci, avec la phrase où le lien apparaît.
- **Cette note renvoie vers · n** : ses liens sortants.
- **Aucun lien** : une ligne d'aide discrète.

Conception jugée par le panel d'experts.
- **Appliqués** :
  - pas de 5e onglet sur téléphone ;
  - « Lier » utilisable au stylet ;
  - libellé tiré de l'id, cible absente en gris ;
  - ADR 0006 ;
  - index incrémental de moins de 50 ms sur 2 000 notes ;
  - `Ctrl K` seulement ;
  - pas de compteur de liens dans la liste.
- **Écart assumé** : le panel voulait reporter la carte globale. Elle est gardée, en mode secondaire et accessible, parce que l'utilisateur l'a demandée.
- **Reportés** :
  - carte locale ;
  - mentions non reliées (le code existe déjà dans `@grio/core`) ;
  - reconnaissance de l'écriture manuscrite ;
  - liens suggérés par l'IA (sous forme de propositions) ;
  - questions des notes liées ajoutées dans Réviser.
