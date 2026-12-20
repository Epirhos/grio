# Grio — Backlog MVP

Extrait du tableau « Fonctionnalités détaillées et priorités » du dossier source, limité aux lignes **MVP**, reformulé en histoires utilisateur avec critère d'acceptation.

Légende priorité : **P0** = sans ça, pas de MVP · **P1** = MVP complet.

## Notes

| # | Histoire | Critère d'acceptation | Prio |
| --- | --- | --- | --- |
| N1 | En cours, je capture une note en < 2 s sans choisir de dossier | `Ctrl/Cmd+N` ou bouton → éditeur focalisé en < 2 s | P0 — fait (J5) |
| N2 | J'écris en Markdown avec LaTeX, code coloré, tableaux | `$x^2$`, blocs ```` ``` ````, tableaux rendus dans l'éditeur · fait (J18) | P0 |
| N3 | Ma note se range seule dans le cours en cours | Note créée pendant un créneau → rattachée à la séance | P0 — fait (J5) |
| N4 | Je relie une note à des notions et vois les rétroliens | `[[notion]]` crée le lien ; la notion liste ses notes | P1 — fait (J7) |
| N5 | Les définitions de mon lexique réapparaissent au survol | Terme défini une fois → souligné partout, popover au survol/appui | P1 — fait (J12) |

## Temps

| # | Histoire | Critère | Prio |
| --- | --- | --- | --- |
| T1 | J'importe mon emploi du temps (iCal / fichier) | URL ou fichier `.ics` → créneaux affichés, rafraîchis | P0 · fichier (J3) et URL (J15) faits |
| T2 | Je fusionne plusieurs agendas (école, travail, perso) | Plusieurs sources, une couleur par source, une vue | P1 — fait en J34 |

## Tâches

| # | Histoire | Critère | Prio |
| --- | --- | --- | --- |
| K1 | Je crée tâches et sous-tâches multi-niveaux avec échéance | Arbre de 3 niveaux (jugé par le panel), avancement calculé · fait (J8) | P0 |
| K2 | Je saisis « CER prosit 3 pour jeudi 18 h » | Titre + échéance extraits, modifiables avant validation | P1 — fait (J5, « 18 h » avec espace corrigé en J35) |
| K3 | Je déclare des dépendances entre tâches | Une tâche en attente est signalée (neutre, jamais bloquante) · fait (J8) | P1 |

## Mémoire

| # | Histoire | Critère | Prio |
| --- | --- | --- | --- |
| M1 | Je crée des cartes depuis une note et les révise (répétition espacée) | Sélection → carte ; file du jour ; FSRS · fait (J9) | P0 |
| M2 | « Reformule d'abord » : je résume avant de voir la comparaison | Après un cours : 3 phrases demandées, puis écarts signalés | P1 — fait (J12) |

## Transverse

| # | Histoire | Critère | Prio |
| --- | --- | --- | --- |
| X1 | Mon assistant IA lit mes cours via MCP (lecture seule) | 5 outils de lecture fonctionnels depuis Claude Desktop · fait (J10 : 7 outils, fermé par défaut) | P0 |
| X2 | Mode focus avec parking des idées | Minuteur + touche « parking » ; fin de bloc → trier les idées | P1 — fait (J12, sites en pause J33) |
| X3 | Fonctionne sur Windows, macOS, Linux, Android, iOS, tablette | Build et lancement OK sur chaque plateforme | P0 — Windows (J17) et Android (J26) construits ; Linux, macOS et iOS par la CI (J35, ADR 0032), à lancer dès le dépôt distant créé |
| X4 | Fonctionne hors-ligne | Toutes les fonctions MVP sans réseau | P0 — fait (tout est local ; seuls Sources, l'assistant IA et l'actualisation des abonnements demandent le réseau) |
| X5 | J'exporte tout en Markdown + JSON | Le coffre est déjà au format ouvert | P0 — fait (coffre ouvert, export J22) |

## Productivité (ajout du 19/12/2026, voir [productivite.md](productivite.md))

| # | Histoire | Critère | Prio |
| --- | --- | --- | --- |
| P1 | Je vois **une** prochaine action avec son « quand / où » | Carte « Prochain pas » en tête d'Aujourd'hui ; « Pas maintenant » → suivante | P0 — fait (J8) |
| P2 | Je démarre une séance liée à une tâche et la reprends où je l'avais laissée | Séance = minuteur + note + sources ; « Prêt à reprendre » demandé à la sortie, affiché à la reprise | P0 — fait (J12, « Où tu en es ? » en fin de focus) |
| P3 | Je capture une pensée en 2 s depuis n'importe où | Raccourci global (ordinateur), partage et widget (mobile) — ordinateur fait en J19 ; compagnon, tuile Android « Capturer » et dictée faits en J45 ; widget d'écran d'accueil plus tard | P0 |
| P4 | Ma durée prévue tient compte de mon historique | Facteur personnel par type de tâche, affiché et modifiable | P1 — fait en J30 |
| P5 | Je réponds à 3 questions avant un cours | Proposées 2 min avant le créneau, réponses non notées | P1 — fait en J28 (fenêtre 15 min avant à 5 min après) |
| P6 | Un surlignage peut devenir une question | Action « En faire une question » sur tout surlignage | P1 — fait en J27 |
| P7 | Mon bilan montre ce que je sais, pas le temps passé | Maîtrise par notion ; série souple (1 jour de grâce par semaine) | P1 — fait en J29 (sans série : régularité facultative, ADR 0026) |

## Sources (navigateur, voir [navigateur.md](../02-design/navigateur.md))

| # | Histoire | Critère | Prio |
| --- | --- | --- | --- |
| S1 | J'ouvre un site à côté de ma note | Côte à côte sur ordinateur et tablette ; feuille du bas sur téléphone | P0 — ordinateur fait en J20 |
| S2 | Je capture un extrait avec sa source | Citation + titre, auteur, date, lien, retour au passage | P0 — ordinateur fait en J20 |
| S3 | J'accède à mes sites en 2 touches | Lanceur Ctrl K : mots-clés, raccourcis de matière, URL, recherche dans mes notes d'abord | P0 — ordinateur fait en J20 |
| S4 | Pendant une séance, mes sites de distraction sont en pause | Liste personnelle, contournable, seulement dans Grio | P1 — fait en J33 (dans Sources, ordinateur) |
| S5 | Je lis une page en mode lecture et la garde hors ligne | Rendu propre + copie Markdown dans le coffre | P1 — fait en J32 (ordinateur ; Android plus tard) |

## Planning répétable et activités (voir [planning-et-activites.md](../02-design/planning-et-activites.md))

| # | Histoire | Critère | Prio |
| --- | --- | --- | --- |
| R1 | Je répète un ou plusieurs créneaux sur N semaines | Sélection → Répéter ; heure murale conservée ; vacances sautées ; conflits signalés | P0 — fait (J6, série J25) |
| R2 | Je copie toute ma semaine vers les suivantes | Copier vers : suivante, N suivantes, semaines cochées | P0 — fait (J6, semaine type J24) |
| R3 | J'enregistre et j'applique une semaine type (A/B) | Modèle nommé, appliqué à n'importe quel lundi, « une sur deux » || P1 — fait en J24 |
| R4 | Je modifie une occurrence ou toute la série | Choix « Cette fois / Toutes les suivantes » || P1 — fait en J25 |
| A1 | Je crée des espaces activités (sport, réseaux, écriture, projet, création) | Mêmes notes, tâches, créneaux ; groupe « Activités » dans la barre latérale | P1 — fait (J4) |
| A2 | Je protège un créneau d'activité | Le planificateur place le travail autour | P1 — fait (le placement évite tout créneau occupé, activités comprises) |
| A3 | Je planifie les publications de mes comptes | Calendrier de contenu idée → publié, un rang par compte | V2 · fait en J41 |
| A4 | Je suis mes mots écrits | Compteur par séance et objectif hebdo | V2 · fait en J38 |
| A5 | Une planche libre pour schémas et moodboards | 6 types d'objets, stylet natif, export PNG et Markdown, PDF plus tard ([évaluation](evaluation-planche.md), ADR 0039) | V2 · fait en J42 |

## Conception (décembre 2026)

| ID | Histoire | Priorité |
| --- | --- | --- |
| C1 | En tant qu'élève, je vois cours et activités dans **un seul Planning**, filtrable par *Tout · Cours · Activités* (ADR 0004). | MVP · fait (J4, J6) |
| C1b | Je crée une **vue** (nom + espaces cochés, ou depuis une sélection dans la barre latérale) qui devient une puce du Planning. | MVP |
| C1c | J'exporte une vue en abonnement `.ics` en lecture seule (ex. « Basket » pour mon coach, « Alternance » pour mon tuteur). | V2 |
| C2 | Je distingue une matière (●) d'une activité (○) partout, et j'ai une page *Activités* avec mes objectifs de la semaine. | MVP · fait (J4, J6) |
| C3 | Le dimanche, une **revue de semaine** de 10 min me montre ce qui est fait et ce qui glisse, puis me propose de répéter la semaine. | MVP — fait en J23 |
| C4 | À la création d'une tâche, Grio me propose une ligne « si… alors » (optionnelle). | MVP — fait (J23 revue de semaine, J31 création, ADR 0028) |
| C5 | Je photographie le tableau et Grio crée une note avec le texte reconnu. | MVP — fait en J26 (Windows, Android ; macOS/Linux plus tard) |
| C6 | Grio ne m'envoie jamais plus de 2 notifications par jour, et aucune pendant une séance. | MVP — fait en J21 |
| C7 | J'exporte une note ou un cours en Markdown ou en PDF. | MVP — fait en J22 |
| C8 | J'ajoute une tâche ou un créneau en une ligne (`Ctrl N`, « + ») ; Grio montre ce qu'il a compris et je corrige d'un geste ([ajouter-et-planifier.md](../02-design/ajouter-et-planifier.md)). | MVP · fait |
| C9 | Une tâche à planifier : « Placer pour moi » propose des séances avant l'échéance, ou je touche une heure dans la grille. | MVP · fait |
| C10 | Je copie un ou plusieurs créneaux et je les colle sur un autre jour ou une autre semaine (Ctrl C / Ctrl V, appui long, stylet). | MVP · fait (J6) |
| E1 | Au premier lancement, Grio est vide : je crée mes cours et activités (démonstration sur demande). | MVP · fait (J4) |
| E2 | Je renomme, recolore, archive ou supprime un cours ou une activité. | MVP · fait (J4) |
| N3b | « Nouvelle note » est l'action principale : 2 clics au plus pour écrire dans le cours de mon choix, même hors de ses heures ; sans choix, la note va dans « À ranger », jamais dans un cours au hasard. | MVP · fait (J5) |
| N6 | J'affiche toutes mes notes dans un écran dédié (filtre par cours, recherche). | MVP · fait (J7) |
| N7 | Je relie des notes (`[[…]]`) et je vois leurs liens mis en évidence : rétroliens et carte des liens. | MVP · fait (J7) |
