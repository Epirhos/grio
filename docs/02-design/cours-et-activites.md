# Mes cours et activités (J4)

Principe : **Grio commence vide et l'élève y met sa vie, pas la nôtre.** Les exemples ne s'affichent que sur demande.

## Premier lancement
- Écran « Bienvenue dans Grio » : deux champs, *Tes cours* et *Tes activités (facultatif)*.
- On tape un nom puis Entrée, ou plusieurs noms séparés par des virgules : « Cyber, Anglais, Maths ».
- Chaque nom devient une puce, retirable d'un geste.
- La couleur de l'aperçu est exactement celle qui sera attribuée. Elle est choisie libre parmi les espaces du même genre : on distingue d'un coup d'œil.
- **C'est parti (n)** crée tout en une fois.
- **Voir une démonstration d'abord** charge les exemples, avec un bandeau « Démonstration ».
  - *Commencer avec mes cours* repart de zéro, après confirmation.
  - Des données de démonstration créées avant ce bandeau sont reconnues à leurs espaces.

## Ensuite
- **Créer** :
  - « + » à côté de *Cours* ou *Activités* dans la barre latérale ;
  - ou « Nouveau cours » / « Nouvelle activité » dans le Classeur.
  - Un nom suffit (Entrée) ; le genre et la couleur ont une valeur par défaut.
- **Modifier** (page de l'espace, bouton *Modifier*) : nom, cours ou activité, genre d'activité, objectif hebdomadaire facultatif, couleur (6 teintes des tokens).
  - Point plein pour un cours, anneau pour une activité, y compris dans le nuancier.
- **Archiver** : masque l'espace du Classeur et de la barre latérale, sans rien perdre. Les archivés sont listés en bas du Classeur et se restaurent depuis *Modifier*.
- **Supprimer** : seulement un espace vide, sans notes, créneaux ni tâches. Sinon Grio propose d'archiver.

Code : `PremiersPas.tsx`, `DialogueEspace.tsx`, `couleurLibre` (`etat/types.ts`).
