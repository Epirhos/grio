# Recommandations : passer à la conception

19 décembre 2026. Version stylisée : [recommandations/recommandations-conception.pdf](recommandations/recommandations-conception.pdf).

## 1. Deux calendriers ? Non : un seul Planning, filtré par des vues

**Verdict** : avoir deux calendriers n'est pas judicieux. Décision détaillée : [ADR 0004](../03-architecture/adr/0004-planning-unique-couches.md).

- **Une seule vérité du temps.** Si le tournage du Reel est dans un calendrier et le TD dans un autre, le conflit ne se voit pas. Le planificateur honnête ne voit pas non plus que la soirée est déjà prise.
- **Moins de charge mentale.** Comparer deux écrans pour savoir si on est libre est exactement la friction que Grio doit supprimer.

### Révision : « Contenu » remplacé par des vues personnelles

La puce *Contenu* était une bonne intuition mal exécutée : elle ne servait qu'aux élèves qui gèrent des comptes. Proposition étudiée : laisser l'élève **créer ses propres calendriers**.

**Jugement : bonne idée sur le besoin, mauvaise forme si on la copie de Google ou Apple.**

| | Calendriers conteneurs (Google, Apple) | **Vues Grio (retenu)** |
| --- | --- | --- |
| Ce que c'est | Un conteneur : chaque événement doit être rangé dans un calendrier | Un filtre nommé : un regroupement d'espaces |
| Classement | Double : l'espace (Basket) **et** le calendrier (Sport) | Unique : on choisit l'espace, la vue suit seule |
| Risque | « Basket est-il un espace ou un calendrier ? » ; deux couleurs en concurrence | Aucun nouveau classement, la couleur reste celle de l'espace |
| Couvre le cas « Contenu » | Oui | Oui : une vue « Contenu » = les espaces Réseaux |

**Implémentation simple** :
1. **Puces du Planning** : *Tout · Cours · Activités* (fournies, calculées), puis les vues de l'élève. 4 vues visibles au plus, les autres dans « Plus ».
2. **Créer une vue en un geste** : bouton « + » au bout des puces → un nom et des espaces à cocher. Ou, dans la barre latérale, sélectionner plusieurs espaces → « Créer une vue ».
3. **Pas de couleur propre** à la vue, pas d'icône, pas de réglages : nom + espaces, c'est tout.
4. **Calendriers externes** (CESI, Google) : chaque calendrier importé devient un espace, donc filtrable.
5. **Ce que les vues permettent en plus** : `Ctrl K` puis « sport » ouvre la vue ; en V2, exporter une vue en abonnement `.ics` en lecture seule (Basket pour le coach, Alternance pour le tuteur).
6. **Repères de publication et Pipeline** : seulement si l'élève a un espace Réseaux. Les autres ne voient jamais ce vocabulaire.

Code : `Vue` (`packages/core/src/model.ts`), `vuesParDefaut` et `filtrerParVue` (`packages/core/src/planning.ts`).

## 2. « Activités » doit exister dans l'application

Décision du 19/12/2026 : « À côté » est abandonné, la section garde sa place sous le nom **Activités**. Options évaluées :

| Nom | Verdict | Raison |
| --- | --- | --- |
| **Activités** | Retenu | Mot connu de tous (« activités extrascolaires »), couvre sport, réseaux, écriture, job. Fait la paire avec *Matières* dans la barre latérale et avec *Cours* dans les puces. |
| À côté | Non (abandonné) | Sonnait secondaire ; un job ou un roman ne sont pas « à côté » de la vie de l'élève. |
| Passions | Non | Intimidant : un job d'alternance ou un projet n'est pas forcément une passion. |
| Loisirs | Non | Exclut le travail et les projets sérieux. |
| Hors cours | Non | Définit par le manque, ton scolaire. |
| Perso | Non | Vague, évoque la vie privée et la confidentialité. |

### Comment il est représenté
1. **Un signe** : une matière est un point plein ●, une activité est un anneau ○, dans la couleur de l'espace. Partout : barre latérale, planning, puces, recherche.
2. **Dans le Planning** : un cours est un bloc teinté. Une activité est un bloc à contour, fond clair. On distingue les deux sans lire.
3. **Une page « Activités »** : une carte par activité, avec son objectif de la semaine (3 séances, 4 000 mots, 2 publications), le prochain créneau et l'interrupteur *Mode examens*.
4. **Dans Aujourd'hui** : une ligne « Ce soir · Basket 19:00 ».
5. **Navigation** :
   - Large : groupe *Activités* dans la barre latérale ; son titre ouvre la page.
   - Compact : l'onglet *Mes cours* devient **Classeur**, avec deux intercalaires : *Cours* et *Activités*. *Réviser* garde son onglet, car c'est l'usage le plus fréquent sur téléphone.
   - Pour rester cohérent, *Classeur* remplace *Mes cours* sur les deux architectures. **À valider.**

## 3. Autres propositions évaluées

Critères : gain de productivité prouvé ou plausible, coût en simplicité, faisabilité, risque légal ou éthique.

| Proposition | Verdict | Raison |
| --- | --- | --- |
| Revue de la semaine (dimanche, 10 min) : ce qui est fait, ce qui glisse, répéter la semaine | **MVP** | Relie planning et répétition. Les plans de mise en œuvre « si… alors » ont un effet moyen à fort (Gollwitzer & Sheeran 2006). |
| Plan « si… alors » proposé à la création d'une tâche | **MVP** | Une ligne, optionnelle. Même source. |
| Photo du tableau ou d'une feuille → note avec texte reconnu | **MVP** | Usage quotidien en cours. OCR natif sur iOS et Android. |
| Notifications plafonnées à 2 par jour, jamais pendant une séance | **MVP** | Règle produit qui ne coûte rien et protège l'attention. |
| Export Markdown et PDF | **MVP** | Le coffre est déjà en Markdown. Évite l'enfermement. |
| Widget écran d'accueil « Prochain pas » | **V2** | Très utile, mais demande une extension native par plateforme (WidgetKit, Glance). |
| Blocage d'apps sur téléphone pendant une séance | **V2** | iOS exige l'autorisation Family Controls d'Apple. Le bouclier web suffit au MVP. |
| Notes partagées en groupe en temps réel | **V2** | Le CRDT est prévu, mais les règles de groupe d'abord (« seul d'abord »). |
| Export vers Anki | **V2** | Demandé par une partie des élèves, pas critique. |
| Enregistrement et transcription du cours | **V2, sous condition** | Un cours oral est une œuvre protégée (CPI, art. L112-2) : accord de l'enseignant obligatoire. Grio le rappellera à chaque enregistrement. |
| Résumé automatique de cours par l'IA | **Non par défaut** | Reformuler soi-même fait mieux retenir (effet de génération, Slamecka & Graf 1978). L'IA vérifie un résumé de l'élève, elle ne l'écrit pas à sa place. |
| Points, badges, classements entre amis | **Non** | Les récompenses tangibles réduisent la motivation intrinsèque (méta-analyse Deci, Koestner & Ryan 1999). La comparaison sociale décourage les plus fragiles. |
| Pomodoro imposé | **Non** | Preuves mitigées. La séance libre avec pauses proposées reste plus souple. |
| Boutique de thèmes communautaires | **Non (V3 au plus tôt)** | Hors sujet tant que le cœur n'est pas solide. |

## 4. Passage à la conception : 4 semaines, puis le code

| Semaine | Contenu | Livrable |
| --- | --- | --- |
| S1 | Périmètre MVP figé, 5 flux clés écrits pas à pas | Liste des écrans, flux en schémas |
| S2 | Composants du design system (bouton, champ, puce, créneau, carte, feuille, barre d'onglets, lanceur) et écrans Large | Spécifications de composants avec états |
| S3 | Écrans Compact, stylet, états vides, chargement, erreur, hors ligne, accessibilité | Écrans complets, contraste AA vérifié |
| S4 | Tests avec 5 étudiants sur le prototype cliquable, corrections, dossier de passation | Rapport de test, maquettes finales, J1 lancé |

**Les 5 flux clés** :
1. Premier lancement et import de l'emploi du temps.
2. Prendre une note en cours (clavier, puis stylet).
3. Faire une séance et la reprendre plus tard.
4. Préparer et répéter sa semaine, avec les activités.
5. Réviser 5 minutes dans le bus.

**Outil** : on continue en HTML et avec le prototype cliquable, branchés sur les vrais tokens. Ce sont ces fichiers qui deviendront l'app ; Figma reste optionnel.

**Critère de sortie** : 4 étudiants sur 5 réussissent les 5 flux sans aide, et le Classeur et les couches sont compris sans explication.

## 5. À valider

1. *Classeur* remplace *Mes cours* (barre latérale et onglet).
2. Pas de calendriers séparés : des **vues personnelles** (nom + espaces) en puces du Planning ; le Pipeline et les repères de publication n'existent que pour les élèves qui ont un espace Réseaux.
3. Le planning de conception en 4 semaines, avec tests auprès de 5 étudiants de ta promotion.

## Sources
- Gollwitzer & Sheeran, 2006, *Advances in Experimental Social Psychology* 38 : méta-analyse des plans de mise en œuvre (d ≈ 0,65).
- Slamecka & Graf, 1978, *Journal of Experimental Psychology: Human Learning and Memory* 4(6) : effet de génération.
- Deci, Koestner & Ryan, 1999, *Psychological Bulletin* 125(6) : récompenses extrinsèques et motivation intrinsèque.
- Code de la propriété intellectuelle, art. L112-2 (« les conférences, allocutions, sermons, plaidoiries et autres œuvres de même nature »).
