# Trame — dossier de conception

18 déc. 2026 · @Ndy

## Résumé

Trame est un logiciel qui réunit en un seul endroit ce que les élèves et les étudiants gèrent aujourd’hui dans trois applications séparées : la prise de notes de cours, l’agenda et la liste de tâches. Son idée centrale est simple : un cours, une tâche et un créneau horaire ne sont pas trois choses différentes, mais un seul objet vu sous trois angles. Une note sait quand elle a été prise, à quel examen elle sert et quand il faudra la réviser ; une tâche sait de quel cours elle vient ; l’agenda se remplit à partir des deux.

Trame repose sur trois piliers :

- **Tout est relié.** Notes, tâches, échéances et notions du programme forment un réseau, et l’élève voit d’un coup d’œil où il en est.
- **L’IA entraîne, elle ne remplace pas.** Elle fait travailler la mémoire de l’élève (questions, rappels, reformulations) au lieu de faire le travail à sa place.
- **Ouvert par conception.** Les données restent chez l’élève, dans un format lisible, et un connecteur MCP natif permet à Claude, ChatGPT, Gemini, Mistral et aux autres assistants de lire et d’écrire dans Trame, avec sa permission.

La cible prioritaire est l’étudiant du supérieur en pédagogie par projets (écoles d’ingénieurs, BUT, prépas), puis le lycéen, d’abord dans l’espace francophone.

> **Mini-lexique.** *MCP (Model Context Protocol)* : norme ouverte qui permet à un assistant d’IA de se brancher sur un logiciel pour en lire les données et y effectuer des actions, de la même façon quel que soit l’assistant. *Local-first* : les données vivent d’abord sur l’appareil de l’utilisateur ; le cloud ne sert qu’à synchroniser.

## Point de départ : ce que ton cursus révèle

Ton propre parcours est un excellent cas d’usage, car il concentre presque toutes les contraintes d’un étudiant moderne. Le tableau ci-dessous traduit chaque observation en un besoin concret pour le logiciel.

| Ce que l’on observe dans ton cursus | Besoin qui en découle pour Trame |
| --- | --- |
| Pédagogie par projets CESI : prosit aller, prosit retour, CER, workshops, livrables, CCTL, soutenances | Comprendre la structure d’un cursus (unités, boucles, livrables) et pas seulement des « pages » libres |
| Des rendus dans des formats imposés : Word, PDF, notebooks Jupyter à convertir en PDF parce que le dépôt les refuse | Exporter proprement vers les formats exigés par l’école, en un geste |
| Une pensée très visuelle : tu simules les objets en 3D et préfères les schémas commentés | Vues en carte, en frise et en schéma, pas seulement en texte |
| Tu retiens mal ce qui te semble inutile à long terme et tu veux les définitions rappelées au-dessus de chaque notion | Un lexique personnel qui réaffiche automatiquement les définitions là où les termes apparaissent |
| Une tendance à dériver du plan et à changer de sujet en cours d’exercice | Un mode « focus » qui range les idées hors sujet dans une zone d’attente au lieu de laisser partir l’attention |
| Des projets de groupe avec répartition des tâches (HumanForYou, équipe B, P, Z et D) | Tâches partagées, responsables, sous-tâches et comptes rendus qui créent eux-mêmes les tâches |
| Une alternance à venir et un emploi à temps partiel aux horaires variables | Un agenda qui mélange école, entreprise, travail et vie personnelle, et qui planifie dans le temps réellement libre |
| Un budget d’autoformation fixe (12 h par semaine en cybersécurité) | Des objectifs hebdomadaires mesurés en temps, avec un suivi honnête du réalisé |
| Tu as déjà demandé un évaluateur de cours (QCM, cas pratiques, questions ouvertes) | La révision active intégrée aux notes, pas dans une application à part |
| Tu travailles déjà avec un assistant IA au quotidien | Un connecteur MCP pour que ton assistant lise tes cours et organise ta semaine directement |

Le constat principal : tes outils actuels sont des îlots. Les notes ne savent rien des échéances, l’agenda ne sait rien des cours, et l’IA ne voit ni l’un ni l’autre sans copier-coller. Trame doit supprimer ces coutures.

## État des lieux : un marché en forte croissance mais fragmenté

Le marché mondial des applications de prise de notes est estimé à 10,8 milliards de dollars en 2026, avec une croissance annuelle d’environ 16,7 % prévue jusqu’en 2034 ([Stratistics MRC](https://www.giiresearch.com/report/smrc1946124-note-taking-app-market-forecasts-global-analysis.html)). Le sous-marché de la prise de notes assistée par IA pèse environ 740 millions de dollars en 2026, et les étudiants en sont le premier segment ([Precedence Research](https://www.precedenceresearch.com/ai-note-taking-market)). Les chiffres varient fortement d’un cabinet à l’autre ; il faut les lire comme un ordre de grandeur, pas comme une vérité.

Aucun acteur ne couvre à la fois les notes, le temps et la mémorisation. Le tableau ci-dessous résume les forces et les angles morts des familles d’outils les plus utilisées (appréciation générale, à vérifier outil par outil avant toute communication publique).

| Famille d’outils | Exemples | Ce qu’ils font bien | Ce qui manque pour un étudiant |
| --- | --- | --- | --- |
| Espaces de travail tout-en-un | Notion, Microsoft Loop | Bases de données, modèles, collaboration | Lents à la saisie en cours, peu adaptés au hors-ligne, aucune notion de mémorisation |
| Notes en réseau | Obsidian, Logseq | Fichiers locaux, liens entre notes, extensions | Courbe d’apprentissage élevée, rien sur l’agenda sans bricolage |
| Notes manuscrites | GoodNotes, Notability, OneNote | Stylet, annotation de PDF, enregistrement audio | Notes « mortes » après le cours, organisation faible |
| Agendas intelligents | Motion, Akiflow, Google Agenda | Planification automatique des tâches | Ignorent le contenu des cours, pensés pour des salariés |
| Listes de tâches | Todoist, TickTick, Microsoft To Do | Sous-tâches, rappels, rapidité | Aucun lien avec le contenu étudié |
| Mémorisation | Anki, RemNote, Quizlet | Répétition espacée efficace | Cartes à créer à la main, séparées des notes |
| IA documentaire | NotebookLM, assistants généralistes | Résumés, questions sur des documents | Font le travail à la place de l’élève, ne planifient rien |
| Espaces numériques scolaires | Pronote, Moodle, ENT | Source officielle des devoirs et des notes | Fermés, peu ergonomiques, impossibles à relier au reste |

La tendance de fond va déjà dans notre sens : les applications phares de 2026 ajoutent toutes des résumés, des quiz et des fiches générés par IA ([Wondershare](https://pdf.wondershare.com/ai-tools/best-note-taking-app-for-students.html)). Mais elles l’ajoutent comme une couche, sans repenser le lien entre le cours, le temps et la mémoire. C’est l’espace libre que Trame vise.

## Attentes actuelles des lycéens et des étudiants

Aujourd’hui, un élève juge un outil de notes sur huit critères, du plus éliminatoire au plus différenciant. Les quatre premiers sont des conditions d’entrée : s’ils manquent, l’outil est abandonné en quelques jours.

1. **Capturer vite, en plein cours.** Ouvrir une note en moins de deux secondes, au clavier, au stylet, en photo du tableau ou en audio, sans choisir d’abord un dossier.
2. **Fonctionner partout, même sans réseau.** Téléphone, tablette, ordinateur, avec synchronisation automatique et un vrai mode hors-ligne (amphithéâtres, transports, wifi d’école saturé).
3. **Être gratuit ou presque.** Le budget étudiant est serré ; une offre gratuite généreuse est attendue, et le paiement doit rester modeste.
4. **Gérer les contenus des matières techniques.** Formules mathématiques (LaTeX), blocs de code, schémas, tableaux et annotation des PDF fournis par les enseignants.
5. **Retrouver n’importe quoi.** Une recherche qui comprend le sens, pas seulement les mots exacts, y compris dans les PDF et l’écriture manuscrite.
6. **Travailler en groupe.** Partager une note, répartir des tâches, savoir qui fait quoi avant une soutenance.
7. **Réviser à partir des notes.** Fiches, quiz et cartes de révision générés à partir de ses propres cours.
8. **Ne pas être surveillé.** Pas de publicité, pas de revente de données, et un contrôle clair sur ce que l’IA peut lire.

Le lycéen ajoute deux attentes propres à son contexte : une articulation avec l’espace numérique de travail de l’établissement (devoirs, emploi du temps) et une interface très simple, car il ne veut pas « configurer » son outil. L’étudiant en école d’ingénieurs ajoute, lui, la gestion des livrables, des projets de groupe et de l’alternance.

### Les plateformes que l’élève gère déjà

Un élève ne jongle pas seulement avec ses notes : il surveille chaque semaine plusieurs plateformes imposées par son établissement, et chacune a ses propres échéances. Trame doit les rassembler, sans prétendre les remplacer.

| Plateforme | Exemples | Ce que l’élève y fait | Ce que Trame doit en tirer |
| --- | --- | --- | --- |
| Espaces numériques de travail | Pronote, ENT régionaux, Moodle, Teams | Devoirs, emploi du temps, supports de cours, dépôts | Emploi du temps et échéances importés, liens vers les supports |
| Plateformes d’évaluation et d’entraînement | Global Exam, THIEA, plateformes de QCM des écoles | Tests de langue, modules en ligne, quiz notés | Échéances, temps à y consacrer et progression saisie ou importée dans le planning |
| Dépôts de livrables | Moodle, plateformes propres aux écoles | Rendre les CER, rapports et notebooks | Tâche « déposer » avec rappel et format exigé |
| Candidatures | Parcoursup, sites d’alternance | Vœux, dossiers, entretiens | Calendrier des étapes et tâches associées |

Le principe est le suivant : chaque plateforme devient une source de tâches et de créneaux dans Trame, par la voie la plus propre disponible. Dans l’ordre de préférence : une interface officielle (API, standard LTI d’intégration aux plateformes pédagogiques, flux de calendrier iCal), puis un import de fichier, puis une saisie rapide guidée. Trame ne stocke jamais les mots de passe de ces plateformes et ne les « aspire » pas automatiquement, ce qui violerait souvent leurs conditions d’utilisation et exposerait les identifiants des élèves.

> **Mini-lexique.** *API* : porte d’entrée officielle qu’un logiciel ouvre pour que d’autres programmes échangent des données avec lui. *LTI (Learning Tools Interoperability)* : norme qui permet de brancher un outil externe dans une plateforme pédagogique comme Moodle. *Extension de navigateur* : petit module ajouté à Chrome ou Firefox qui agit sur les pages que l’on visite.

### Faut-il un navigateur web intégré ?

Un vrai navigateur complet intégré n’est pas judicieux, mais un panneau web léger et une extension de navigateur le sont. Le tableau compare les trois options.

| Option | Avantages | Inconvénients | Verdict |
| --- | --- | --- | --- |
| Navigateur complet intégré | Tout au même endroit, suivi du temps passé sur chaque plateforme | Énorme surface d’attaque (cookies de session, identifiants), maintenance lourde des correctifs de sécurité, application plus lourde, source de distraction, soupçons de triche pendant les évaluations en ligne | À éviter |
| Panneau web latéral | Ouvrir un support ou une plateforme à côté de sa note, capturer un extrait en un geste | Doit rester isolé : moteur web du système, session séparée, aucune automatisation | Utile, en V2 |
| Extension de navigateur | L’élève garde son navigateur habituel ; il envoie une page, un extrait ou une échéance vers Trame en un clic | Une extension par navigateur à maintenir | À privilégier, dès la V2 |

Pour la navigation « intelligente » (lire une page pour en tirer des tâches), le connecteur MCP suffit : c’est l’assistant IA de l’élève, avec son propre navigateur, qui lit la page et appelle les outils de Trame. Trame reste ainsi léger, sûr, et ne devient jamais responsable des sessions de l’élève sur des sites tiers.

## Ce qui sera attendu entre 2027 et 2032

D’ici cinq à six ans, la valeur d’un outil d’étude ne sera plus de produire du contenu, puisque l’IA le fera partout, mais de prouver et de consolider ce que l’élève a réellement appris. Sept évolutions soutiennent cette prévision ; ce sont des projections raisonnées, pas des certitudes.

**1. Le retour de l’effort comme valeur.** Une étude du MIT Media Lab a mesuré par électroencéphalogramme que les participants qui rédigeaient avec un assistant IA montraient la connectivité cérébrale la plus faible, et ceux qui écrivaient seuls la plus forte ([MIT Media Lab](https://www.media.mit.edu/publications/your-brain-on-chatgpt/)). Les auteurs parlent de « dette cognitive » : le confort d’aujourd’hui se paie en capacité d’apprendre demain. L’étude porte sur 54 participants et n’est pas encore relue par les pairs, mais elle cristallise une inquiétude que les écoles et les parents partageront de plus en plus. Les outils qui « font à la place » seront regardés avec méfiance ; ceux qui « font travailler » seront recommandés.

**2. Plus d’oral, plus de sur table, plus de compétences.** Pour contourner la triche par IA, les évaluations se déplacent vers les soutenances, les examens sans appareil et les approches par compétences. L’élève aura besoin de s’entraîner à expliquer à voix haute et de montrer une progression.

**3. L’assistant IA devient l’interface principale.** En 2026, le protocole MCP compte plus de 10 000 serveurs publics actifs et il est pris en charge nativement par OpenAI, Google, Microsoft et d’autres ([DEV Community](https://dev.to/gentic_news/mcp-hits-10k-servers-97m-monthly-sdk-downloads-by-may-2026-1jbk)). L’élève de 2030 dira à son assistant « organise ma semaine de révisions » plutôt que d’ouvrir cinq applications. Un logiciel sans connecteur deviendra invisible.

**4. Une réglementation plus exigeante.** Dans l’Union européenne, les obligations de transparence de l’AI Act s’appliquent depuis le 2 août 2026, et les règles des systèmes d’IA à haut risque, dont ceux qui évaluent les acquis ou orientent les élèves, s’appliqueront à partir du 2 décembre 2027 ([Learnsignal](https://www.learnsignal.com/blog/eu-ai-act-high-risk-rules-delayed-2027/)). Un outil grand public doit être conçu dès le départ pour rester du bon côté de cette ligne.

**5. Des parcours hybrides.** Alternance, stages, double cursus, emplois étudiants : l’emploi du temps devient un puzzle entre plusieurs lieux. L’agenda devra fusionner plusieurs sources et planifier dans le temps réellement disponible.

**6. La preuve d’apprentissage comme capital.** Les recruteurs et les écoles regarderont de plus en plus les portfolios et les traces de projets. Les notes et les projets d’un étudiant deviendront un actif qu’il voudra exporter et montrer.

**7. La santé mentale et la souveraineté des données.** La surcharge et l’anxiété liées aux échéances sont déjà fortes ; un outil qui culpabilise sera rejeté. En parallèle, les familles et les établissements exigeront des données hébergées en Europe, chiffrées, et des modèles d’IA capables de tourner sur l’appareil.

## Vision et principes fondateurs

La vision tient en une phrase : **Trame est le fil qui relie ce que tu apprends, ce que tu dois faire et le temps que tu as.** Au centre du modèle se trouve la *notion* (une idée du programme : « l’équilibre de Nash », « le chiffrement RSA »). Chaque note, chaque tâche et chaque créneau s’y accroche, et chaque notion porte une jauge de maîtrise qui monte quand l’élève révise et descend avec le temps.

*Diagram: Tout s’accroche à la notion : note, tâche et créneau sont reliés (modèle central · une notion, trois vues)*

La note explique la notion, la tâche la fait travailler, et l’agenda place les deux dans le temps réellement disponible.

Six principes guident toutes les décisions de conception :

1. **Zéro friction à la capture, toute l’intelligence après.** On écrit d’abord, on range ensuite ; c’est le logiciel qui propose le classement.
2. **L’effort de l’élève d’abord, l’IA ensuite.** L’IA n’intervient qu’après une tentative personnelle, pour comparer, questionner et combler les trous.
3. **Le temps est une donnée, pas un décor.** Toute note et toute tâche ont une place dans le temps : quand elles sont nées, quand elles comptent, quand les revoir.
4. **Visuel avant textuel.** Cartes, frises et jauges permettent de comprendre l’état de son travail en un regard.
5. **Bienveillant mais honnête.** Le planning ne ment pas sur le temps disponible, et il replanifie sans culpabiliser quand une journée déraille.
6. **Tes données, ton IA, tes règles.** Format ouvert, export complet, chiffrement de bout en bout et libre choix de l’assistant IA via MCP.

## Douze idées de rupture

Ces douze idées sont classées de la plus structurante à la plus spécifique. Les cinq premières forment le noyau du produit ; les suivantes créent l’attachement et la diffusion.

### Le noyau

1. **La capture qui sait où elle est.** Quand tu ouvres Trame pendant un créneau de cours, la note se range toute seule dans le bon cours, la bonne séance et la bonne notion, avec le support du professeur déjà attaché. Aucun outil actuel ne relie automatiquement la note à l’emploi du temps ; c’est pourtant la première source de désordre.
2. **« Reformule d’abord », le mode anti-dette cognitive.** Après un cours, Trame te demande d’écrire ou de dicter ton propre résumé en trois phrases. Ensuite seulement, l’IA compare avec tes notes complètes et te montre ce que tu as oublié ou mal compris. C’est la réponse directe à la crainte des écoles : l’IA renforce l’apprentissage au lieu de le court-circuiter, ce qui en fait un argument de vente auprès des enseignants et des parents.
3. **La carte de maîtrise.** Chaque notion du programme apparaît comme une case colorée sur une carte : verte si elle est maîtrisée, orange si elle s’efface, rouge si elle n’a jamais été travaillée. La couleur est calculée à partir des quiz, des rappels et d’une courbe d’oubli. Avant un examen, l’élève voit en un regard où concentrer son effort.
4. **Le planificateur honnête.** Trame apprend ton vrai rythme : si tu sous-estimes systématiquement la durée d’un CER de 40 %, il corrige l’estimation. Il refuse de placer plus de travail que le temps réellement libre (cours, alternance, emploi, sommeil) et, quand une journée déraille, il redistribue le reste sans reproche. Les révisions sont placées automatiquement aux moments où la courbe d’oubli l’exige.
5. **Les tâches qui se découpent seules.** « Rendre le CER du prosit 3 » devient automatiquement une suite de sous-tâches ordonnées (relire les notes du scribe, définir les mots-clés, rédiger, relire, exporter en PDF, déposer), chacune avec une durée estimée et une dépendance. Le découpage vient de modèles de livrables propres à chaque école.

### L’attachement

6. **Le lexique vivant.** Chaque terme technique est défini une seule fois, puis sa définition réapparaît dans un petit encadré discret partout où le terme revient, dans toutes les notes. C’est exactement le besoin que tu as exprimé, et il est universel chez les élèves qui découvrent un vocabulaire nouveau.
7. **Le mode focus avec « parking ».** Pendant un bloc de travail, toute idée hors sujet se tape dans une zone d’attente d’une touche, au lieu d’ouvrir un nouvel onglet. À la fin du bloc, Trame propose de transformer ces idées en tâches ou de les jeter. L’attention reste sur le plan sans que l’idée soit perdue.
8. **Le coach d’oral.** L’élève explique une notion à voix haute ; Trame transcrit, repère les termes manquants, les phrases floues et les étapes sautées, puis pose une question de relance. C’est l’entraînement aux soutenances et aux oraux, qui prendront de plus en plus de place.
9. **Le journal de bord automatique.** Chaque semaine, Trame produit un bilan factuel : notions travaillées, temps réel par matière, tâches terminées, progression de la maîtrise. L’élève le garde pour lui ou l’exporte vers un portfolio de compétences, un livret d’alternance ou un dossier de candidature.

### La diffusion

10. **Les packs de cursus.** Un délégué de promotion, un enseignant ou un élève publie la structure du semestre (unités, prosits, échéances, modèles de livrables) ; toute la promotion l’importe en un clic. Chaque pack attire une classe entière : c’est le moteur de croissance du produit.
11. **La salle de projet.** Un espace de groupe où le compte rendu d’une réunion crée lui-même les tâches et les attribue (« P se charge de la bibliographie avant jeudi »), avec un tableau de qui fait quoi jusqu’à la soutenance.
12. **Le pont IA universel.** Trame expose un serveur MCP : l’assistant de l’élève, quel qu’il soit, peut chercher dans ses cours, créer des tâches et proposer un planning, sous contrôle. Conséquence économique majeure : l’essentiel du calcul d’IA est fait par l’assistant que l’élève possède déjà, ce qui réduit fortement les coûts de Trame.

## Fonctionnalités détaillées et priorités

Le produit se découpe en quatre modules qui partagent la même base de données : Notes, Temps, Tâches et Mémoire. Le tableau indique la version où chaque fonction doit apparaître : MVP (première version utilisable), V2 (première année) ou V3 (au-delà).

| Module | Fonction | Version |
| --- | --- | --- |
| Notes | Éditeur rapide en Markdown avec formules LaTeX, blocs de code colorés et tableaux | MVP |
| Notes | Capture contextuelle : la note se range selon le créneau de l’emploi du temps | MVP |
| Notes | Liens entre notes et notions, rétroliens (« cette notion apparaît dans 4 notes ») | MVP |
| Notes | Lexique vivant avec encadrés de définition automatiques | MVP |
| Notes | Import et annotation des PDF et diaporamas des enseignants | V2 |
| Notes | Stylet, reconnaissance de l’écriture manuscrite et des formules | V2 |
| Notes | Photo du tableau redressée et transcrite ; audio du cours synchronisé avec la note, avec l’accord de l’enseignant | V2 |
| Notes | Schémas et cartes mentales dessinés à partir d’une note | V3 |
| Temps | Emploi du temps importé (fichier iCal, ENT, Moodle) et fusion de plusieurs agendas | MVP |
| Temps | Planificateur honnête : placement automatique dans le temps libre réel | V2 |
| Temps | Apprentissage des durées réelles et correction des estimations | V2 |
| Temps | Replanification sans culpabilité après une journée manquée | V2 |
| Tâches | Tâches, sous-tâches sur plusieurs niveaux, dépendances et échéances | MVP |
| Tâches | Saisie en langage naturel (« CER prosit 3 pour jeudi 18 h ») | MVP |
| Tâches | Modèles de livrables et découpage automatique | V2 |
| Tâches | Salle de projet de groupe avec attribution et compte rendu qui crée les tâches | V2 |
| Mémoire | Quiz et cartes générés depuis les notes, répétition espacée | MVP |
| Mémoire | Mode « Reformule d’abord » | MVP |
| Mémoire | Carte de maîtrise par notion | V2 |
| Mémoire | Coach d’oral avec transcription et questions de relance | V3 |
| Transverse | Serveur MCP (lecture au MVP, écriture sous validation en V2) | MVP |
| Transverse | Mode focus avec parking des idées | MVP |
| Transverse | Packs de cursus partagés | V2 |
| Transverse | Journal de bord hebdomadaire et export portfolio | V2 |

Le MVP doit pouvoir être construit par une petite équipe : il réunit un éditeur, un agenda importé, des tâches et une révision simple, tous reliés. C’est le lien entre les modules, et non le nombre de fonctions, qui fait la différence dès la première version.

## Le connecteur MCP

Trame expose un serveur MCP officiel, ce qui le rend utilisable depuis la plupart des assistants du marché : Claude, ChatGPT, Gemini, Copilot, Cursor et d’autres prennent déjà en charge le protocole ([Digital Applied](https://digitalapplied.com/blog/mcp-adoption-statistics-2026)). Le principe est le suivant : l’assistant ne voit pas tout Trame, il dispose d’une liste d’outils précis, chacun avec une permission.

> **Mini-lexique.** *Serveur MCP* : petit programme qui décrit à l’assistant les actions possibles (« outils ») et les données consultables (« ressources »). *OAuth* : mécanisme standard qui permet d’autoriser une application à accéder à un compte sans lui donner son mot de passe. *Portée (scope)* : périmètre exact d’une autorisation, par exemple « lecture seule des notes de maths ».

### Deux modes de connexion

- **Local** : sur ordinateur, l’application Trame lance son serveur MCP sur la machine elle-même. Les données ne quittent jamais l’appareil, ce qui convient aux assistants installés en local et aux modèles qui tournent hors-ligne.
- **Distant** : un serveur MCP hébergé, protégé par OAuth, pour les assistants dans le navigateur ou sur téléphone. Il ne déchiffre que ce que la portée autorisée permet.

La spécification MCP a été révisée en juillet 2026 pour devenir sans état, c’est-à-dire sans session conservée côté serveur ([Tech Insider](https://tech-insider.org/au/what-model-context-protocol-actually-does/)). Le serveur Trame doit donc être conçu sans état dès le départ : chaque appel porte tout ce dont il a besoin.

### Les outils exposés

| Outil | Ce qu’il fait | Permission par défaut |
| --- | --- | --- |
| `chercher_notes` | Recherche par sens dans les notes, filtrable par matière et par date | Lecture, accordée à la connexion |
| `lire_note` | Renvoie une note et ses liens | Lecture |
| `emploi_du_temps` | Renvoie les créneaux et le temps libre d’une période | Lecture |
| `lister_taches` | Tâches et sous-tâches avec état et échéance | Lecture |
| `etat_maitrise` | Jauge de maîtrise par notion | Lecture |
| `creer_tache` | Crée une tâche et ses sous-tâches | Écriture, validation de l’élève |
| `ajouter_a_note` | Ajoute un bloc dans une note, marqué « écrit par l’IA » | Écriture, validation |
| `proposer_planning` | Propose un planning que l’élève accepte ou modifie dans Trame | Proposition seulement, jamais appliquée seule |
| `creer_quiz` | Crée un quiz à partir de notes choisies | Écriture, validation |
| `enregistrer_revision` | Note le résultat d’une révision faite avec l’assistant | Écriture, validation |

Trame fournit aussi des « prompts » MCP prêts à l’emploi, que l’assistant propose à l’élève : « Prépare ma semaine », « Interroge-moi sur le prosit en cours », « Fais le point avant l’examen de vendredi ».

### Les garde-fous

- **Portées fines** : l’élève choisit matière par matière ce que l’assistant peut lire. Les notes privées (journal personnel) ne sont jamais exposées.
- **Journal d’accès visible** : chaque lecture et chaque écriture faite par un assistant apparaît dans un historique consultable et annulable.
- **Mode examen** : un interrupteur coupe tout accès IA pendant une épreuve, et l’établissement peut le vérifier.
- **Défense contre l’injection de consignes** : une note partagée par un camarade peut contenir un texte piégé qui cherche à manipuler l’assistant. Trame marque ces contenus comme « provenant d’un tiers » et n’expose jamais d’outil capable d’envoyer des données vers l’extérieur.

## Architecture technique

Trame est une application *local-first* : toutes les données et la plupart des calculs vivent sur l’appareil, et le cloud ne sert qu’à relayer des données chiffrées entre les appareils de l’élève.

*Diagram: Les données vivent sur l’appareil, le cloud ne fait que relayer (architecture · appareil, cloud et assistants IA)*

Les assistants IA passent toujours par un serveur MCP, local ou distant, jamais directement par la base de données.

> **Mini-lexique.** *CRDT (Conflict-free Replicated Data Type)* : structure de données qui permet à deux appareils modifiés hors-ligne de fusionner leurs changements sans conflit. *Embedding* : représentation d’un texte sous forme de nombres, qui permet de chercher par le sens plutôt que par les mots exacts.

| Couche | Choix recommandé | Raison |
| --- | --- | --- |
| Ordinateur | Tauri (cœur en Rust, interface web) | Plus léger et plus sûr qu’Electron ; Electron reste possible puisque tu le maîtrises déjà avec Jema |
| Téléphone et tablette | React Native, ou natif pour le stylet | Partage de code avec l’interface web, accès au stylet et au hors-ligne |
| Interface et éditeur | React, TypeScript, éditeur ProseMirror ou TipTap | Éditeur de référence, extensible (LaTeX, code, encadrés) |
| Données locales | SQLite et CRDT (Automerge ou Yjs) | Fusion hors-ligne fiable, collaboration en temps réel |
| Recherche | Index plein texte et embeddings calculés sur l’appareil | Recherche par le sens sans envoyer les notes à un serveur |
| IA locale | Petit modèle de langage compressé, exécuté sur l’appareil | Quiz simples, classement des notes, fonctionnement hors-ligne |
| Synchronisation | Relais chiffré, clés générées et gardées côté client | Le serveur ne peut pas lire les données |
| Connecteur | SDK MCP officiel en TypeScript, serveur sans état | Compatibilité maximale et conformité à la spécification révisée |
| Format de stockage | Markdown avec en-tête YAML, et JSON pour les tâches et l’agenda | Lisible sans Trame, export trivial, aucune captivité |

## Sécurité, vie privée et conformité

La sécurité n’est pas une couche ajoutée à la fin : c’est un argument de vente auprès des familles et des établissements, et c’est aussi le terrain où ton profil cybersécurité fait la différence.

**Protection des données**

- Chiffrement de bout en bout de la synchronisation : le serveur stocke des données qu’il ne peut pas lire.
- Hébergement dans l’Union européenne, aucune publicité, aucune revente, aucun entraînement de modèle sur les notes des élèves.
- Export complet en un clic dans un format ouvert (Markdown et JSON), conformément au droit à la portabilité du RGPD.

**Mineurs**

- En France, un mineur peut consentir seul au traitement de ses données par un service en ligne à partir de 15 ans ; en dessous, l’accord d’un parent est requis. Le parcours d’inscription des lycéens doit le gérer.
- Aucune fonction sociale publique (profil visible, classement) pour les comptes de mineurs.

**Intelligence artificielle**

- Transparence : tout contenu produit par l’IA est marqué comme tel dans les notes, ce qui répond aux obligations de transparence de l’AI Act.
- Rester hors du « haut risque » : Trame ne note jamais un élève pour le compte d’un établissement et ne fait aucune recommandation d’orientation. La jauge de maîtrise est un outil personnel, consultable par l’élève seul. Cette frontière doit être validée par un juriste avant toute offre aux établissements.
- Enregistrement des cours : l’audio d’un enseignant n’est enregistré qu’avec son accord, rappelé à l’écran à chaque enregistrement.

**Sécurité applicative**

- Jetons d’accès MCP à courte durée de vie, révocables depuis Trame, avec portées minimales.
- Modélisation des menaces dès la conception (méthode STRIDE), tests d’intrusion avant chaque version majeure et programme de signalement de vulnérabilités.
- Signature et vérification des packs de cursus partagés, pour qu’un pack piégé ne puisse pas injecter de consignes ou de liens malveillants.

## Marché cible et positionnement

Le point d’entrée est l’étudiant francophone en pédagogie par projets, parce que c’est lui qui souffre le plus de la dispersion entre cours, livrables et groupes, et parce qu’une seule promotion convaincue peut en entraîner d’autres via les packs de cursus.

| Segment | Besoin dominant | Rôle dans la stratégie | Ordre d’attaque |
| --- | --- | --- | --- |
| Étudiants d’écoles d’ingénieurs et de BUT en pédagogie par projets | Livrables, projets de groupe, alternance | Cœur de cible et testeurs | 1 |
| Étudiants en classes préparatoires et en licence | Mémorisation intensive, examens sur table | Élargissement naturel | 2 |
| Alternants | Agenda école et entreprise, livret de compétences | Forte valeur, prêts à payer | 2 |
| Lycéens (première et terminale) | Bac, grand oral, organisation | Grand volume, exige une version simplifiée et adaptée aux mineurs | 3 |
| Délégués et enseignants | Diffuser la structure d’un cours | Prescripteurs, auteurs des packs | 1 |
| Établissements | Outil recommandé à leurs élèves, conforme RGPD | Licences, plus tard | 4 |
| Afrique francophone | Usage mobile, connexion intermittente | Le mode hors-ligne devient un avantage décisif | 3 |

**Phrase de positionnement.** Pour les étudiants qui jonglent entre cours, projets et emploi du temps chargé, Trame est l’outil d’étude qui relie les notes, les tâches et le temps, et qui fait travailler la mémoire au lieu de la remplacer. Contrairement à Notion ou à GoodNotes, il sait quand réviser quoi, et il fonctionne avec l’assistant IA que l’élève utilise déjà.

**Atouts majeurs face à la concurrence**

- Le lien automatique note, tâche et temps, qu’aucun concurrent ne propose nativement.
- Une posture pédagogique défendable (l’IA qui entraîne) qui ouvre la porte des enseignants au lieu de la fermer.
- Des coûts d’IA faibles grâce au MCP, donc un prix bas tenable.
- Les packs de cursus, qui créent un effet de réseau par promotion.
- La confiance : local, chiffré, européen, export libre.

## Modèle économique

Le modèle recommandé est un freemium généreux, sans publicité, complété plus tard par des licences d’établissement. Les prix ci-dessous sont des hypothèses de départ à tester auprès des étudiants, pas des chiffres validés.

| Offre | Contenu | Prix de départ (hypothèse) |
| --- | --- | --- |
| Gratuit | Notes, tâches et agenda illimités sur un appareil, connecteur MCP en lecture et écriture, packs de cursus, révision espacée | 0 € |
| Trame+ | Synchronisation chiffrée multi-appareils, planificateur honnête, carte de maîtrise, salles de projet étendues, IA intégrée pour ceux qui n’ont pas d’assistant | environ 3 à 4 € par mois, tarif annuel réduit |
| Établissement | Comptes pour toute une promotion, packs officiels, mode examen vérifiable, support | par élève et par an, négocié |

Deux décisions rendent ce modèle viable. D’abord, ce qui fait venir les élèves (le lien entre les modules, les packs, le MCP) reste gratuit, ce qui maximise la diffusion. Ensuite, ce qui coûte réellement de l’argent (la synchronisation et le calcul d’IA hébergé) est réservé à l’offre payante, et le MCP permet à la majorité des utilisateurs de ne pas en avoir besoin.

## Feuille de route 2027-2032

La première étape est à ta portée dès le premier semestre 2027 : un prototype que tu utilises toi-même, qui sert aussi de projet portfolio en développement sécurisé. On ne passe à la phase suivante que lorsque le critère d’usage est atteint.

*Diagram: Cinq phases, chacune débloquée par un critère d’usage réel (feuille de route · 5 phases, 4 critères de passage)*

Le prototype de la phase 0 rejoint naturellement tes objectifs : il démontre des compétences en développement, en architecture et en sécurité (chiffrement, OAuth, modélisation des menaces d’un serveur MCP), ce qui en fait une pièce forte pour une candidature en alternance cybersécurité.

## Risques et parades

Le risque principal n’est pas technique : c’est d’arriver avec un outil de plus dans un marché où les élèves sont déjà installés. Chaque parade vise à réduire le coût du changement.

| Risque | Pourquoi il est sérieux | Parade |
| --- | --- | --- |
| Les géants copient (Notion, Microsoft, Google) | Ils ont la distribution et l’argent | Miser sur ce qu’ils font mal : spécialisation scolaire, packs de cursus, posture pédagogique, local-first |
| Coût du changement d’outil | Les élèves ont déjà des années de notes ailleurs | Import en un clic depuis Notion, Obsidian, OneNote et les fichiers Markdown |
| Trame perçu comme un outil de triche | Les écoles pourraient l’interdire | Mode « Reformule d’abord », mode examen vérifiable, marquage des contenus IA |
| Dépendance aux assistants IA tiers | Leurs règles et leurs prix changent | MCP standard plus un petit modèle local pour les fonctions de base |
| Conformité (mineurs, AI Act) | Amendes et perte de confiance | Rester hors du haut risque, juriste avant l’offre établissement, hébergement européen |
| Complexité du produit | Tout faire, c’est ne rien faire bien | MVP limité à quatre modules reliés, chaque ajout justifié par l’usage réel |
| Épuisement d’un fondateur étudiant | Le projet concurrence les études et l’alternance | Construire le MVP comme projet fil rouge et portfolio, chercher un ou deux associés, s’appuyer sur les dispositifs d’incubation étudiante |

## Sources

- [Stratistics MRC, marché des applications de prise de notes 2026-2034](https://www.giiresearch.com/report/smrc1946124-note-taking-app-market-forecasts-global-analysis.html)
- [Precedence Research, marché de la prise de notes par IA 2026-2035](https://www.precedenceresearch.com/ai-note-taking-market)
- [Wondershare, panorama des applications de notes pour étudiants en 2026](https://pdf.wondershare.com/ai-tools/best-note-taking-app-for-students.html)
- [MIT Media Lab, « Your Brain on ChatGPT »](https://www.media.mit.edu/publications/your-brain-on-chatgpt/)
- [DEV Community, adoption de MCP en mai 2026](https://dev.to/gentic_news/mcp-hits-10k-servers-97m-monthly-sdk-downloads-by-may-2026-1jbk)
- [Digital Applied, statistiques d’adoption de MCP en 2026](https://digitalapplied.com/blog/mcp-adoption-statistics-2026)
- [Tech Insider, révision sans état de la spécification MCP](https://tech-insider.org/au/what-model-context-protocol-actually-does/)
- [Learnsignal, calendrier de l’AI Act après le règlement 2026/1744](https://www.learnsignal.com/blog/eu-ai-act-high-risk-rules-delayed-2027/)

Les appréciations sur les outils concurrents et les prix proposés relèvent de connaissances générales et d’hypothèses ; ils sont à vérifier avant toute communication publique.
