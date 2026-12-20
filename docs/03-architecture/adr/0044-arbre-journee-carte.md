# ADR 0044 — Barre latérale en arbre, « Ma journée » et carte des liens en cartes (J47)

## Contexte
L'utilisateur a proposé trois références visuelles : une barre latérale en arbre, un bilan du jour en tuiles et une carte de liens en cartes reliées. Le panel les a jugées, puis adaptées à l'identité Grio : sobre, tokens, jamais de rouge pour un retard.
- **Élèves et UI/UX** : la structure oui, le style non. Pas d'avatar ni de violet plein, l'élément actif garde le fond `--selected`.
- **Pédagogie** : un cours déroulé montre d'abord ce qu'il y a à faire (par échéance), puis les notes récentes.
- **Profs et parents** : badge neutre (nombre de tâches à faire), jamais d'alerte colorée.
- **Devs** : sous-activités sur un seul niveau, par un simple `parentId` (pas d'arbre profond à maintenir).
- **Juriste et sécurité** : aucune donnée nouvelle hors de l'appareil.

## Décision
1. **Arbre** (`ArbreEspaces`) :
   - Un cours se déroule : 5 tâches à faire (par échéance), puis 5 notes récentes, et « Tout voir ».
   - Une activité se déroule : ses sous-activités (`Espace.parentId`, couleur héritée), « + Sous-activité », puis ses tâches.
   - Traits de liaison discrets. L'état déroulé est mémorisé sur l'appareil (`grio.arbre`).
   - Supprimer une activité fait remonter ses sous-activités au premier niveau.
2. **Ma journée** (section « Ensuite » de l'accueil) :
   - Tuiles : grande heure en chiffres tabulaires, trait à la couleur du cours, cours en petit, titre.
   - Une tuile se déplie : fin, durée, tâche liée, Focus.
   - Demain et après-demain tiennent en une ligne (pastilles de couleur, plage horaire, nombre de créneaux) qui mène au Planning.
3. **Carte des liens** :
   - Jusqu'à 40 notes affichées : des cartes (titre, cours, nombre de liens) avec un liseré à la couleur du cours ; au-delà, des points.
   - Liens en courbes fléchées (qui renvoie vers qui), légende par cours, marges pour qu'aucune carte ne sorte du cadre.
   - Pas de couleurs « à faire / en cours » : une note n'a pas d'état.

## Conséquences
- `parentId` est facultatif : les coffres existants restent valides.
- Restent à faire :
  - la page d'une activité qui regroupe les objectifs de ses sous-activités ;
  - le glisser-déposer d'une activité sous une autre.
