# Mes cours et activités (J4, revu en J4 bis)

Principe : **Grio commence vide, et l'élève y met sa vie, pas la nôtre.** Créer un cours ou une activité doit être aussi simple qu'écrire son nom.

## Premier lancement
- Écran « Bienvenue dans Grio » avec deux champs : *Tes cours* et *Tes activités (facultatif)*.
  - On tape un nom puis Entrée, ou plusieurs noms séparés par des virgules.
  - La couleur montrée dans l'aperçu est celle qui sera attribuée.
- **C'est parti (n)** crée tout d'un coup.
- **Voir une démonstration d'abord** affiche des exemples sous un bandeau, que l'on quitte avec *Commencer avec mes cours*.

## Créer : un nom, et c'est tout
- Le « + » à côté de *Cours* ou *Activités* (barre latérale), ou *Nouveau cours* / *Nouvelle activité* (Classeur), ouvre **un champ directement dans la liste**.
- Entrée crée le cours ou l'activité, et le champ reste ouvert pour en enchaîner d'autres. Échap ou un champ vide le referme.
- Il n'y a ni fenêtre ni choix à faire :
  - l'endroit du clic dit s'il s'agit d'un cours ou d'une activité ;
  - la couleur est attribuée automatiquement, en prenant la moins utilisée.

## Modifier : sur place, depuis la page de l'espace
- **Nom** : toucher le titre pour le modifier. Entrée valide, Échap annule.
- **Couleur** : toucher la pastille, qui ouvre un nuancier de **12 teintes**.
  - Chaque teinte a une variante sombre.
  - Contraste ≥ 3:1 en thème clair et ≥ 6:1 en thème sombre.
  - Point plein pour un cours, anneau pour une activité.
- **Menu « ··· »** :
  - *Passer en activité* / *Passer en cours* ;
  - *Archiver* / *Restaurer* ;
  - *Supprimer*, seulement si l'espace est vide ; sinon Grio propose d'archiver.
- **Objectif (activités)**, seulement si l'élève le veut, sous forme de phrase :
  - « Je veux en faire **3 fois** par semaine » ou « Je veux y passer **4 heures** par semaine » ;
  - mesuré avec le Planning (nombre de créneaux ou temps passé) ;
  - affiché dans le Classeur sous la forme « 2 / 3 fois » ou « 1,5 h / 4 h ».

## Ce qui a été retiré, et pourquoi
- **Genre d'activité** (sport, création…) : il ne changeait rien à l'écran.
- **Unités « mots » et « publications »** : Grio ne sait pas les mesurer. Elles reviendront avec les outils correspondants (compteur de mots, pipeline de contenu), comme options d'une activité.
- **Fenêtre de création** : trop de champs pour un geste censé prendre 2 secondes.

Code :
- `CreationEnLigne.tsx`, `EnteteEspace.tsx` (en-tête et `ObjectifPhrase`), `PremiersPas.tsx` ;
- `couleurLibre` (`etat/types.ts`) ;
- migration des anciennes données : `migrerEspace` (`etat/stockage.ts`).
