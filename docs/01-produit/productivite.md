# Grio, moteur de productivité de l'élève

> Objectif : que l'élève **apprenne plus en moins de temps et finisse ce qu'il commence**, sans que l'app devienne compliquée.
> Règle de tri : on ne garde que ce qui s'appuie sur une recherche solide **et** tient en un geste.

## 0. Ce que dit la recherche (et ce qu'on en retient)

| Constat | Source | Niveau de preuve | Ce que Grio en fait |
| --- | --- | --- | --- |
| S'interroger (practice testing) et espacer les révisions sont les 2 seules techniques « très utiles » sur 10. Relire et surligner : faible utilité. | Dunlosky et al., 2013, *Psychological Science in the Public Interest* 14(1) | Revue de référence | Les notes produisent des questions ; les révisions sont planifiées. Le surlignage devient une question. |
| Se poser des questions **avant** le cours améliore l'apprentissage, même en se trompant. | Richland, Kornell & Kao, 2009 ; Kornell, Hays & Bjork, 2009 | Solide, effet variable selon la procédure (revue 2023) | « 3 questions avant le cours ». |
| Un plan « quand X, alors je fais Y » augmente nettement l'atteinte d'un objectif (d ≈ 0,65 sur 94 tests). | Gollwitzer & Sheeran, 2006 | Méta-analyse | Chaque tâche placée devient « Mardi 14 h, bibliothèque : je rédige l'intro ». |
| Une tâche inachevée occupe l'esprit ; **faire un plan précis** suffit à libérer l'attention. | Masicampo & Baumeister, 2011, *JPSP* 101(4) | Plusieurs études, même équipe | Capture en 2 s et « Vider ma tête » en fin de journée. |
| Changer de tâche laisse un « résidu d'attention » ; une note « prêt à reprendre » le réduit. | Leroy, 2009 ; Leroy & Glomb, 2018 | Expérimental | « Où j'en suis » demandé en 10 s quand on quitte une séance. |
| On sous-estime sa propre durée (thèses : 34 j prévus, 55 réels ; ~30 % à l'heure). Les observateurs extérieurs se trompent moins. | Buehler, Griffin & Ross, 1994 | Classique, très répliqué | Planificateur honnête : prévision fondée sur **ton historique**, pas sur ton estimation. |
| Les pauses planifiées améliorent l'humeur et l'efficacité par rapport aux pauses libres… | Biwer et al., 2023 | 1 étude (87 étudiants) | Pauses régulières proposées par défaut… |
| … mais d'autres études trouvent l'inverse pour la fatigue et la motivation. | Études 2025 (Pomodoro / Flowtime / libres) | Contradictoire | … et réglables, sans dogme Pomodoro. |
| Les débuts de période (lundi, mois, semestre) relancent la motivation, brièvement. | Dai, Milkman & Riis, 2014 | Terrain, à grande échelle | « Nouvelle semaine » : bilan en 5 min le lundi. |
| Se souvenir à plusieurs **en même temps** fait retrouver moins de choses que seul (collaborative inhibition) ; l'effet grandit avec la taille du groupe. | Marion & Thorley, 2016, *Psychological Bulletin* (64 études) | Méta-analyse | En groupe : **d'abord seul, puis ensemble**. |
| Dans un groupe, l'effort individuel baisse quand la contribution est invisible (paresse sociale). | Latané, Williams & Harkins, 1979 ; Karau & Williams, 1993 | Méta-analyse | Contributions visibles par personne, rôles explicites. |
| La simple présence du téléphone réduirait les capacités (« brain drain »)… | Ward et al., 2017 | **Réplication directe échouée** (2022), méta-analyses divergentes | On n'en fait **pas** un argument. Le mode Séance agit sur les distractions réelles (notifications, sites), pas sur un mythe. |
| Manuscrit > clavier pour les notes… | Mueller & Oppenheimer, 2014 | **Non répliqué** (Morehead et al., 2019) | Grio ne moralise pas : stylet et clavier sont égaux. Ce qui compte, c'est **reformuler** et **s'interroger**. |
| Travailler « à côté » de quelqu'un (body doubling) aiderait à démarrer. | Témoignages ; aucun essai randomisé | Faible | Proposé en **expérimental**, optionnel. |

> Principe d'honnêteté : Grio n'affiche jamais une promesse que la recherche ne tient pas.

## 1. La boucle Grio

Toute la productivité tient en 4 temps, qui correspondent aux 4 entrées de navigation :

```
  AVANT            PENDANT           APRÈS              PLUS TARD
  Aujourd'hui  →   Mes cours    →    Planning     →     Réviser
  se préparer      capter            placer, finir      retenir
```

L'élève ne voit pas « des fonctions » : il voit, à chaque moment, **la prochaine chose utile**.

## 2. Les propositions

Statut : **MVP** (dans la première version), **V2**, **Exp.** (expérimental, désactivé par défaut).

### P1. Le Prochain pas : une seule chose à faire, maintenant (MVP)
- En haut d'« Aujourd'hui » : **une** action, pas une liste. Elle est choisie selon le créneau en cours, l'échéance, la durée disponible avant le prochain cours et l'énergie déclarée (facultatif).
- Formulée comme une intention de mise en œuvre : *« 14 h – 15 h 30 · Bibliothèque · Rédiger l'intro du CER »*. Un bouton : **Commencer**.
- « Pas maintenant » propose la suivante. Pas de culpabilité, pas de rouge.
- *Pourquoi :* le coût de décision (« par quoi je commence ? ») est le premier frein au démarrage. Gollwitzer & Sheeran, 2006.

### P2. Séance : démarrer, tenir, reprendre (MVP)
- **Commencer** ouvre une séance liée à la tâche : durée prévue, note de travail, sources ouvertes à côté.
- **Bouclier** (optionnel) : pendant la séance, le navigateur intégré bloque les sites que **l'élève** a listés, et Grio coupe ses propres notifications. Sur iPhone et iPad, Grio propose un filtre Concentration (Focus filters d'Apple) ; sur Android, le mode Ne pas déranger. Jamais de blocage imposé.
- **Pauses** : régulières par défaut (25/5 ou 50/10), avec un réglage « à mon rythme ». Les études se contredisent, donc l'élève choisit.
- **Prêt à reprendre** : en quittant la séance, une question, 10 secondes : *« Où tu en es, et la prochaine étape ? »* (texte, voix ou stylet). À la séance suivante, cette note s'affiche en premier.
- *Pourquoi :* résidu d'attention (Leroy, 2009) et note de reprise (Leroy & Glomb, 2018).

### P3. Vider ma tête (MVP)
- **Capture en 2 secondes**, partout : raccourci global sur ordinateur, widget, écran verrouillé, bouton d'action, partage depuis n'importe quelle app. Grio range plus tard (matière et date déduites du contexte).
- **Fermer la journée** (2 min, le soir, optionnel) : ce qui reste est replacé et chaque tâche ouverte reçoit son « quand / où ». L'élève peut décrocher.
- *Pourquoi :* les buts inachevés parasitent l'attention, et un plan précis suffit à les apaiser (Masicampo & Baumeister, 2011).

### P4. Planificateur honnête (MVP, déjà maquetté en 04)
- Durée prévue = estimation × **ton** facteur historique pour ce type de tâche (« tes 4 derniers CER : +40 % »). C'est la vue extérieure appliquée à soi.
- **Rétroplanning automatique** : une date d'examen ou de rendu remonte le temps et place les séances, y compris les révisions espacées.
- *Pourquoi :* biais de planification (Buehler et al., 1994).

### P5. Des notes qui s'interrogent (MVP pour la base, V2 pour l'IA)
- **3 questions avant le cours** : 2 minutes avant un cours, Grio propose 3 questions sur le chapitre (issues du plan du cours, de l'élève ou de l'IA, toujours validées). Se tromper est normal, c'est le but.
- **« ? » dans la marge** : pendant la prise de notes, un « ? » tracé au stylet ou tapé crée une question à résoudre.
- **Surligner → question** : un surlignage propose *« En faire une question ? »*. Le surlignage seul a une faible utilité, la question en a une forte.
- **Après le cours** : Grio propose 3 à 5 cartes issues de la note (propositions validées par l'élève, comme tout écrit IA), placées en répétition espacée.
- *Pourquoi :* testing et espacement (Dunlosky et al., 2013) et prétest (Richland et al., 2009).

### P6. Raconte-le : l'oral, signature de Grio (V2)
- Le griot transmet par la parole. Grio en fait une méthode : l'élève **explique la notion à voix haute** (1 à 3 min) ; Grio transcrit localement, compare à la note et montre **ce qui manque** (« tu n'as pas parlé de la clé privée »).
- Sert aussi à préparer les soutenances et les prosits.
- *Pourquoi :* auto-explication et récupération active (Dunlosky et al., 2013 : auto-explication d'utilité moyenne, testing d'utilité forte). C'est l'idée la plus distinctive : **aucune app de notes ne fait de l'oral une méthode de révision.**

### P7. Maîtrise plutôt qu'heures (MVP)
- Le bilan ne compte pas le temps passé mais **ce que tu sais retrouver** : taux de réussite par notion, notions fragiles, et la suivante à revoir.
- Pas de série qui punit. Une **série souple** : 1 jour manqué par semaine n'efface rien.
- **Nouvelle semaine** (lundi, 5 min) : ce qui a marché, ce qui glisse, les 3 priorités. Même chose en début de mois et de semestre.
- *Pourquoi :* effet « nouveau départ » (Dai et al., 2014). Principe « bienveillant mais honnête ».

### P8. Groupe : seul d'abord, ensemble ensuite (V2)
- **Projet de groupe** : tâches avec un responsable nommé et des contributions visibles par personne. Pas de classement : de la visibilité.
- **Seul d'abord** : pour un brainstorm, une révision ou un rétro, chacun écrit 5 minutes **seul**, puis Grio fusionne et regroupe les idées. C'est la technique du groupe nominal.
- **Puzzle (jigsaw)** : chaque membre devient « référent » d'une partie et produit la fiche et les questions que les autres révisent. Grio tient la carte « qui sait quoi » (mémoire transactive, Wegner, 1987).
- **Séance ensemble** (Exp.) : travail silencieux côte à côte, en ligne, caméra facultative, avec un objectif annoncé au début et un bilan d'une ligne à la fin.
- *Pourquoi :* collaborative inhibition (Marion & Thorley, 2016) et paresse sociale (Karau & Williams, 1993).

### P9. Le Fil : tout est relié sans effort (MVP, fondation)
- Le moteur de contexte (`coursEnCours`, déjà dans `packages/core`) rattache automatiquement chaque note, source web, tâche, carte et enregistrement au cours en cours.
- Conséquence : on ne range rien. On retrouve tout par cours, par notion ou par date.
- C'est ce qui rend les autres propositions gratuites pour l'élève : P1, P5 et le navigateur s'appuient sur le Fil.

## 3. Ce que Grio refuse (anti-productivité)

- Les tableaux de bord de temps passé (heures ≠ apprentissage).
- Les notifications de rappel culpabilisantes et le rouge.
- Les classements entre élèves.
- Les fonctions qui demandent de l'organisation **avant** de pouvoir écrire.

## 4. Mesurer que ça marche

Indicateurs produit (locaux et anonymes, opt-in) :
- délai entre ouverture de l'app et début d'une séance (cible : < 10 s) ;
- part des tâches finies à l'heure prévue par le planificateur honnête ;
- taux de réussite des cartes à J+7 et J+30 ;
- part des notes ayant au moins une question.

## Sources
- Dunlosky et al., 2013 : [résumé APS](https://www.psychologicalscience.org/news/releases/which-study-strategies-make-the-grade.html), [AFT](https://www.aft.org/ae/fall2013/dunlosky)
- Gollwitzer & Sheeran, 2006 : [Université de Constance](https://www.socmot.uni-konstanz.de/publications/implementation-intentions-and-goal-achievement-meta-analysis-effects-and-processes), [NCI](https://cancercontrol.cancer.gov/brp/research/constructs/implementation-intentions)
- Masicampo & Baumeister, 2011 : [PubMed](https://pubmed.ncbi.nlm.nih.gov/21688924/)
- Leroy, 2009 : [RePEc](https://ideas.repec.org/a/eee/jobhdp/v109y2009i2p168-181.html) ; Leroy & Glomb : [UW Bothell](https://www.uwb.edu/news/2024/05/17/an-ongoing-study-on-the-success-of-staying-focused)
- Buehler, Griffin & Ross, 1994 : [PDF](https://bear.warrington.ufl.edu/brenner/mar7588/Papers/buehler-et-al-1994.pdf)
- Biwer et al., 2023 : [PubMed](https://pubmed.ncbi.nlm.nih.gov/36859717/) ; comparaison 2025 : [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC12292963/)
- Richland, Kornell & Kao, 2009 : [PDF](https://learninglab.uchicago.edu/Pre-Testing_files/RichlandKornellKao.pdf) ; revue 2023 : [Springer](https://link.springer.com/10.1007/s10648-023-09814-5)
- Dai, Milkman & Riis, 2014 : [PDF Wharton](https://faculty.wharton.upenn.edu/wp-content/uploads/2014/06/Dai_Fresh_Start_2014_Mgmt_Sci.pdf)
- Marion & Thorley, 2016 : [Liverpool](https://livrepository.liverpool.ac.uk/3002331/)
- Ward et al., 2017, réplication échouée : [PubMed](https://pubmed.ncbi.nlm.nih.gov/36007374/), méta-analyse : [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC10525686/)
- Morehead, Dunlosky & Rawson, 2019 : [Springer](https://www.doi.org/10.1007/s10648-019-09468-2)
- Body doubling, état des preuves : [Popular Science](https://www.popsci.com/health/body-doubling-focus-benefits/)
