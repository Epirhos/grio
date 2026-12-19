# ADR 0004 — Un seul Planning, avec des couches

- Statut : proposé
- Date : 2026-12-19
- Contexte produit : [planning-et-activites.md](../../02-design/planning-et-activites.md), [recommandations-conception.md](../../01-produit/recommandations-conception.md)

## Contexte

La maquette 16 montrait un **calendrier de contenu** pour les réseaux sociaux, en plus du Planning. L'élève aurait eu deux grilles de temps : l'une pour les cours et les activités, l'autre pour ses publications. Deux grilles de temps produisent deux vérités. Un tournage placé dans le calendrier de contenu ne serait pas vu par le planificateur honnête ni par la détection de conflits. L'élève devrait aussi comparer deux écrans pour savoir s'il est libre.

## Décision

1. **Une seule grille de temps : le Planning.** Tout ce qui occupe du temps y est un `Creneau` : un cours, une séance de travail, un entraînement, un tournage, une session d'écriture.
2. **Des vues, pas des calendriers.** En haut du Planning, des puces : *Tout*, *Cours*, *Activités*, puis les **vues créées par l'élève** (« Alternance », « Sport »…). Une `Vue` est un regroupement nommé d'espaces : un filtre, jamais un conteneur. Un créneau appartient à un espace ; la vue ne fait que le montrer ou le cacher (`vuesParDefaut`, `filtrerParVue` dans `packages/core/src/planning.ts`).
3. **Une publication est un repère, pas un bloc** (uniquement si l'élève a un espace Réseaux). Publier est un instant. La `Publication` (date prévue) s'affiche comme un repère fin en haut de la colonne du jour, à la manière des échéances. Le travail qu'elle demande (écrire, tourner, monter) devient des créneaux normaux.
4. **L'outil spécifique de l'espace Réseaux est un Pipeline**, pas un calendrier : des colonnes Idée → Brouillon → Prêt → Programmé → Publié, une ligne par compte. Le Pipeline répond à la question « où en est chaque contenu ? ». Le Planning répond à la question « quand ? ».
5. **Calendriers externes** (emploi du temps CESI en `.ics`, Google) : chaque calendrier importé devient un **espace** (ou est rangé dans des matières existantes), donc filtrable par les vues, jamais affiché dans un second écran.
   *Mise en œuvre (J3, 19 déc. 2026)* : le rangement se fait **par intitulé** (« Prosit aller - Cybersécurité » → Cybersécurité), deviné puis corrigeable ; un intitulé inconnu peut créer un nouvel espace. Réimporter remplace l'import précédent de la même source (`sourceId` « ics:… »), sans toucher aux créneaux de l'élève.

## Conséquences

- Le cœur garde une seule fonction `conflits()` et une seule `equilibre()` pour tous les types (déjà le cas dans `packages/core/src/planning.ts`).
- `Publication` garde `datePrevue`. L'UI la projette en repère. Aucun changement de modèle n'est nécessaire.
- La maquette 16 est remplacée par la maquette 18 (Planning à couches et Pipeline).
- Coût : les puces doivent rester lisibles : 3 puces fournies, 4 vues personnelles visibles au plus, les suivantes dans « Plus ».

## Révision du 19/12/2026

La puce *Contenu* est retirée : elle ne servait qu'aux élèves qui gèrent des comptes. Elle est remplacée par les vues personnelles, qui couvrent ce cas (une vue « Contenu » = les espaces Réseaux) et tous les autres. Les calendriers personnalisés au sens Google/Apple (conteneurs à choisir pour chaque événement) sont **refusés** : ils doubleraient les espaces et obligeraient l'élève à classer deux fois.
