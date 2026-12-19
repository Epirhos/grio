# Planning répétable et activités

> Rôle : [direction v2](direction-v2.md). Logique : `packages/core/src/planning.ts`. Maquettes : 15 et 16.

## 1. Répéter une semaine (ou quelques créneaux)

Les semaines d'un élève se ressemblent. Refaire son planning chaque dimanche est une perte de temps, et c'est souvent ce qui fait abandonner les agendas.

### Trois gestes, du plus simple au plus puissant

| Geste | Ce qui se passe | Où |
| --- | --- | --- |
| **Sélectionner → Répéter** | Un ou plusieurs créneaux (Maj + clic, lasso au stylet, appui long sur téléphone) → *Répéter* → « chaque semaine · 4 fois » ou « jusqu'au 21 juin ». | Planning |
| **Copier la semaine** | Menu de la semaine → *Copier vers…* : semaine suivante, les N suivantes, ou des semaines cochées. | En-tête du Planning |
| **Semaine type** | *Enregistrer comme semaine type* (« Semaine A », « Semaine d'entreprise » pour les alternants), puis *Appliquer* à n'importe quelle semaine. Les semaines A/B se règlent avec « une semaine sur deux ». | Menu de la semaine |

### Règles
- **Heure murale conservée** : un créneau du mardi à 14:00 reste à 14:00 après le changement d'heure. C'est testé dans le cœur.
- **Vacances** : les semaines sans cours (déduites du calendrier importé, ou cochées) sont sautées automatiquement, et l'aperçu les montre barrées.
- **Conflits signalés, jamais écrasés** : avant de valider, l'aperçu montre les chevauchements (« 2 conflits : Anglais jeudi 17:00 »). L'élève choisit : garder les deux, décaler ou ignorer cette semaine.
- **Séries** : chaque copie garde un lien avec sa série. Modifier ou supprimer propose *Cette fois* ou *Toutes les suivantes*, comme dans les agendas que l'élève connaît déjà.
- **Tâches répétées** : une tâche récurrente (« Rendre le TD de maths ») se répète avec ses sous-tâches. Chaque occurrence a son propre état, et le planificateur honnête apprend de toutes.

## 2. Les activités : un seul Grio pour toute la vie de l'élève

Sport, création, réseaux sociaux, projets personnels, écriture : ce sont souvent eux qui débordent sur les révisions, ou qui disparaissent en période d'examens. Les ignorer rend le planning faux.

### Principe : les **Espaces**
Une matière est un espace. Un sport, un compte Instagram, un roman ou un projet perso aussi. **Même structure** : notes, tâches, créneaux, sources. On n'apprend rien de nouveau. Dans la barre latérale, deux groupes : *Matières* et *Activités*.

> **Révisé le 19 déc. 2026 (J4 bis)** : l'élève ne choisit plus de « genre d'activité ». Un espace est un **cours** ou une **activité**, rien de plus. Les outils ci-dessous deviendront des **options que l'on active dans une activité** (« Ajouter un pipeline de contenu », « Compter les mots »), proposées au moment où elles servent. Ils ne dépendent plus d'un type choisi à la création. L'objectif hebdomadaire se limite à ce que Grio mesure : **fois** ou **heures** par semaine.

Chaque type d'espace ajoute **un seul** outil spécifique, et rien de plus :

| Type | Outil en plus | Objectif hebdo possible |
| --- | --- | --- |
| Sport | Séances avec ressenti (facile / bien / dur) ; repos respecté | séances ou minutes |
| Réseaux sociaux | **Pipeline de contenu** : idée → brouillon → prêt → programmé → publié, une ligne par compte. Les dates de publication apparaissent comme repères dans le Planning ([ADR 0004](../03-architecture/adr/0004-planning-unique-couches.md)) | publications |
| Écriture | **Compteur de mots** par séance ; reprendre là où on s'est arrêté | mots |
| Projet perso | Jalons et prochaine étape (même logique que les tâches) | minutes |
| Création (musique, dessin, vidéo…) | **Planche** d'inspiration (voir § 3) | minutes ou séances |

### Comment « Activités » est représenté
- **Signe** : matière = point plein ●, activité = anneau ○, dans la couleur de l'espace.
- **Planning** : un cours est un bloc teinté, une activité un bloc à contour. Puces *Tout · Cours · Activités* puis les **vues personnelles** de l'élève (« Alternance », « Sport »…) : un seul Planning, jamais deux calendriers.
- **Page Activités** : une carte par activité (objectif de la semaine, prochain créneau), interrupteur *Mode examens*.
- **Navigation** : groupe *Activités* dans la barre latérale (Large) ; intercalaire *Activités* dans l'onglet *Classeur* (Compact, à valider). Détails : [recommandations-conception.md](../01-produit/recommandations-conception.md).

### Ce qui change dans le planning
- **Créneaux protégés** : un entraînement ou un bloc d'écriture peut être marqué *protégé*. Le planificateur honnête place le travail scolaire **autour**, sans le grignoter.
- **Équilibre de la semaine** : une barre discrète montre la répartition cours / travail / sport / création. Pas de jugement, juste une information. Elle signale seulement si une activité disparaît depuis 2 semaines : « Pas de sport depuis 12 jours. On le replace ? »
- **Période d'examens** : un réglage « mode examens » réduit les objectifs des activités sans les supprimer, et les restaure ensuite.
- **Le Prochain pas** peut être une activité : « 18:00 · Montage du Reel de jeudi · 45 min ».

### Pourquoi c'est de la productivité, pas une distraction
Les recherches sur la récupération montrent que le **détachement mental**, la **détente** et les **expériences de maîtrise** hors travail (apprendre un loisir, progresser dans un sport) sont associés à moins d'épuisement émotionnel et à plus de satisfaction de vie (Sonnentag & Fritz, 2007 ; échantillon de salariés, à transposer prudemment aux étudiants). Planifier les activités les protège. Ce sont souvent eux qui sautent en premier, et l'élève s'épuise.

### Ce que Grio ne fait pas
- **Publier sur les réseaux à la place de l'élève.** Les API de publication changent souvent et ont des conditions strictes, et c'est le métier d'outils dédiés. Grio prépare et rappelle. Le bouton *Ouvrir l'app* ouvre la bonne application avec le texte copié.
- Suivre les statistiques des comptes. Ce n'est pas le rôle de Grio, et ce serait une distraction de plus.

## Sources
- Sonnentag & Fritz, 2007, *Journal of Occupational Health Psychology* 12(3) : [PubMed](https://pubmed.ncbi.nlm.nih.gov/17638488/), [Université de Mannheim](https://www.sowi.uni-mannheim.de/en/sonnentag/research/measures-and-tools)

## Importer un emploi du temps (J3)

Planning → **Importer** → choisir le fichier `.ics` (export CESI, Moodle, Google, Outlook).

1. Grio affiche ce qu'il a lu : nom du calendrier, nombre de créneaux, période, éléments ignorés (journée entière, annulés).
2. Chaque intitulé distinct est rangé dans un espace. Grio le devine (« TD Maths » → Mathématiques, mais « Travaux pratiques » ne va pas dans Travail) et l'élève peut corriger. « Nouvel espace » crée une matière dans une couleur qu'aucune autre matière n'utilise.
3. **Importer** ajoute les créneaux et ouvre la première semaine à venir. Réimporter le même calendrier remplace l'import précédent : pas de doublons, et les créneaux de l'élève ne bougent pas.

Lecture : `lireIcs` et `devinerEspace` (`packages/core/src/ics.ts`).
- Répétitions quotidiennes et hebdomadaires, dates exclues, séances déplacées ou annulées.
- Heures UTC ou locales, passage à l'heure d'été.

Limite : une heure avec `TZID` est lue dans le fuseau de l'appareil.
