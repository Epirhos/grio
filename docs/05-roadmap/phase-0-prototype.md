# Phase 0 — Prototype personnel (S1 2027)

Objectif : un Grio que **tu utilises toi-même** chaque jour à CESI.
Critère de passage à la phase 1 : **4 semaines d'usage quotidien** avec notes, emploi du temps importé et révisions.

## Jalons

| # | Jalon | Contenu | Backlog | Fait quand |
| --- | --- | --- | --- | --- |
| J0 | Préparation | Dossier organisé, design system, ADR, prototype HTML | — | ✅ 19 déc. 2026 |
| J1 | Squelette | App Tauri 2, tokens, coquille Large/Compact, Aujourd'hui, Classeur (Cours · Activités), Planning (vues, Répéter, créneaux), Réviser (questions « ? »), notes en texte brut | X3, C1, C1b | ✅ 19 déc. 2026 (fenêtre Windows à valider sur ta machine) |
| J2 | Coffre + notes | Coffre Markdown, éditeur TipTap (LaTeX, code, tableaux), liste des notes | N1, N2, X5 | Notes écrites et relues après redémarrage · **fait le 19 déc. 2026** (ADR 0005). LaTeX et tableaux : faits en J18 |
| J3 | Agenda | Import `.ics` (export CESI / Moodle), vue semaine (réf. 01) et frise du jour (réf. 02) | T1, T2 | **Import de fichier fait le 19 déc. 2026**, optionnel : pas d'export disponible, l'emploi du temps se saisit à la main (J6) |
| J4 | Mes cours et activités | Premier lancement vide (démo sur demande) ; créer, renommer, recolorer, archiver un cours ou une activité | E1, E2 | Tes vrais cours et activités créés en moins de 2 min · **fait le 19 déc. 2026** ([cours-et-activites.md](../02-design/cours-et-activites.md)) |
| J5 | Note en 2 clics | « Nouvelle note » = action principale (barre latérale, « + » téléphone, Ctrl N) ; puce de cours proposée (en cours → dernier/prochain → « À ranger »), changée d'un geste ; fin du rattachement imposé | N3, N3b | Note dans un cours qui n'a pas lieu maintenant en ≤ 2 clics, PC et téléphone · **fait le 20 déc. 2026** ([note-en-2-clics.md](../02-design/note-en-2-clics.md)) |
| J6 | Planning à la main | Copier / coller / dupliquer / déplacer des créneaux ; coller une semaine sur une autre ; Ctrl C / Ctrl V, appui long et stylet | C10 | Emploi du temps du semestre saisi à la main en < 10 min · **fait le 20 déc. 2026** ([planning-a-la-main.md](../02-design/planning-a-la-main.md)) |
| J7 | Toutes les notes et leurs liens | Écran « Notes » : toutes les notes (filtre par cours, recherche) ; liens `[[note]]` entre notes, rétroliens, carte des liens mettant en évidence les notes reliées | N6, N7 | Retrouver une note et voir ce qui y renvoie en 1 écran · **fait le 20 déc. 2026** ([notes-et-liens.md](../02-design/notes-et-liens.md), ADR 0006) |
| J8 | Tâches (suite) | Sous-tâches, avancement, préférences de journée (saisie en une ligne et placement : faits le 19 déc.) | K1, K2, K3 | Tes CER suivis dans Grio · **fait le 20 déc. 2026** ([taches.md](../02-design/taches.md)) |
| J9 | Mémoire | Cartes + FSRS + file du jour · **fait le 20 déc. 2026** ([reviser.md](../02-design/reviser.md)) | M1 | 1 révision par jour pendant 1 semaine |
| J10 | MCP lecture | Serveur MCP local branché sur Claude Desktop ; expose notes (`chercher_notes` via l'index), tâches **avec étapes et dépendances**, Planning · **fait le 20 déc. 2026** ([assistant-ia.md](../02-design/assistant-ia.md)) | X1 | « Qu'ai-je à rendre cette semaine ? » répond juste |
| J11 | Mobile | Build Android (téléphone + tablette), puis iOS via Mac/CI ; transfert `.grio` chiffré avec fusion sans perte · **Android et transfert faits le 20 déc. 2026** ([mobile-et-transfert.md](../02-design/mobile-et-transfert.md), ADR 0009) ; iOS en attente d'un Mac | X3 | Grio sur ton téléphone |
| J12 | Lexique, focus, reformule · **fait le 20 déc. 2026** ([lexique-focus-reformule.md](../02-design/lexique-focus-reformule.md), ADR 0010) | N4, N5, X2, M2 | — | MVP complet |
| J13 | Écrire à la main · **fait le 20 déc. 2026** ([encre.md](../02-design/encre.md), ADR 0011) : moteur web commun, palette, papiers, gomme, lasso, rejet de la paume, fusion trait par trait | E1 | Écrire au stylet sur PC, tablette et téléphone |
| J14 | Identité et personnalisation · **fait le 20 déc. 2026** ([personnalisation.md](../02-design/personnalisation.md), ADR 0012) : trame, 8 encres testées, ambiances, thème auto, teinte, police des notes | P1 | Reconnaître son Grio d'un coup d'œil |
| J15 | S'abonner à un emploi du temps par lien · **fait le 20 déc. 2026** (ADR 0013) : commande native anti-SSRF, identifiants stables, actualisation toutes les 6 h, jamais d'effacement silencieux, lien secret | P1 | Plus aucune saisie d'emploi du temps |
| J16 | Brancher l'assistant en un clic · **fait le 20 déc. 2026** (ADR 0014) : extension MCPB figée, sans Node.js à installer, premier contact confirmé par le journal | P2 | L'IA utilisable sans terminal |
| J17 | Version de test · **faite le 20 déc. 2026** ([guide-de-test.md](guide-de-test.md)) : installateur Windows (NSIS, MSI) et APK Android signé, avec abonnement iCal et extension IA | P1 | Tester sur de vrais appareils |
| J18 | Formules et tableaux · **fait le 20 déc. 2026** (ADR 0015) : KaTeX embarqué, `$` d'argent jamais converti, aides pour lycéens, tableaux GFM, cartes rendues | N2 | Un cours de maths pris en note sans quitter Grio |
| J19 | Capturer depuis n'importe où · **fait le 20 déc. 2026** (ADR 0016) : raccourci global, fenêtre de capture sans accès aux données, file avec accusé de réception, note « Idées du jour », arrière-plan sur demande | P3 (ordinateur) | Une idée notée en 2 s pendant un TP, sans quitter l'outil |
| J20 | Sources · **fait le 20 déc. 2026** (ADR 0017) : site à côté de la note (vue web sans accès à Grio), citation avec source et retour au passage (Simple ou APA), sites épinglés, Ctrl K vers le web, moteur au choix | S1, S2, S3 (ordinateur) | Un exposé documenté sans quitter la note, sources citées proprement |
| J21 | Rappels bienveillants · **fait le 20 déc. 2026** (ADR 0018) : veille d'un rendu non planifié, questions 15 min avant un cours, matin ; 2 par jour, rien en séance ni la nuit ; proposés une fois, journal visible | C6 | Plus aucun rendu oublié, sans se sentir harcelé |
| J22 | Exporter · **fait le 20 déc. 2026** (ADR 0019) : PDF (page de garde, formules, encre vectorielle, numéros de page) et Markdown portable (zip avec dessins en SVG, liens relatifs), réponses masquées + corrigé, notes privées exclues par défaut, PDF Android par le service d'impression | C7 | Un cours rendu ou imprimé pour réviser, sans perte |
| J23 | Revue de la semaine · **fait le 20 déc. 2026** (ADR 0020) : carte du dimanche 17 h, Fait / À replacer / Semaine suivante, gestes annulables, copie de semaine sans doublon, « si… alors » sur la tâche clé, réflexion privée | C3, C4 (partiel) | Une semaine revue et la suivante prête en quelques minutes |
| J24 | Semaine type · **fait le 20 déc. 2026** (ADR 0021) : enregistrer la semaine (créneaux faits main), appliquer 1 à 16 semaines, une sur deux ou A/B, vacances sautées, sans doublon, annulable ; proposée dans la revue du dimanche | R3 | Une semaine remplie en un geste |
| J25 | Occurrence ou série · **fait le 20 déc. 2026** (ADR 0022) : geste appliqué à cette fois, puis « Aussi les suivantes (n) » (message, barre de sélection, Alt S), scission de série, heure murale gardée, icône de série | R4 | Un changement d'horaire en cours d'année en un geste |
| J26 | Photo du tableau · **fait le 20 déc. 2026** (ADR 0023) : photo ré-encodée sans EXIF/GPS dans `pieces/`, texte lu sur l'appareil (Windows.Media.Ocr, ML Kit Android), bloc « à vérifier », gestes annulables, export zip/PDF, corbeille 30 j | C5 | Le tableau devient une note, sans rien envoyer en ligne |
| J27 | Surlignage → question · **fait le 20 déc. 2026** (ADR 0024) : surligneur `==…==` une teinte, bulle au tap « Je formule » / « Texte à trous » (refusé au-delà de 60 %), un Ctrl Z, « Voir la question », liste des surlignages sans question | P6 | Le geste le plus courant devient une carte de révision |
| J28 | Échauffement avant un cours · **fait le 20 déc. 2026** (ADR 0025) : carte 15 min avant à 5 min après, 3 questions du cours (dernière séance puis plus fragiles), non notées, rien enregistré ; amorces si aucune carte ; fin → note de cours | P5 | Arriver en cours la tête déjà dedans |
| J29 | Ce que je sais · **fait le 20 déc. 2026** (ADR 0026) : maîtrise par notion (≥ 80 % des cartes, jamais une moyenne), barre neutre, « À consolider » + « Réviser ces cartes », projection en fourchette avant un contrôle, régularité facultative sans série | P7 | Le bilan montre ce que l'élève sait |
| J30 | Durées personnelles · **fait le 20 déc. 2026** (ADR 0027) : facteur réel/prévu par cours + type (médiane, ≥ 3 mesures fiables), proposition « souvent 1 h 30 pour 1 h prévue », ajustement du planning facultatif (≥ 5), temps passé en une touche, historique effaçable | P4 | Le planning colle au vrai rythme de l'élève |
| J31 | Si… alors à la création · **fait le 20 déc. 2026** (ADR 0028) : champ sur la fiche (déplié > 1 h ou avec échéance), ébauche grisée sans heure inventée + « Utiliser », action après ajout rapide, phrase affichée sur Prochain pas et au focus | C4 | Démarrer devient un réflexe |
| J32 | Page gardée et mode lecture · **fait le 20 déc. 2026** (ADR 0029) : « Garder la page » dans Sources (extraction lisible, revalidée par Rust), Markdown neutre, note privée « Contenu tiers », mode lecture 68 caractères | S5 | Lire et garder ses sources, même sans réseau |
| J33 | Sites en pause pendant un focus · **fait le 20 déc. 2026** (ADR 0030) : liste personnelle vide par défaut, filtrage par Rust dans Sources seulement (redirections et fenêtres comprises), bandeau « en pause » avec « Mettre de côté » ou « Ouvrir quand même (5 min) » | S4 | Rester concentré sans se sentir surveillé |
| J34 | Plusieurs agendas · **fait le 20 déc. 2026** (ADR 0031) : agenda = source du créneau, nom et couleur transférés, rangée « Agendas » (masquer dans le Planning) seulement s'il y en a plusieurs, chevauchements entre agendas, retrait annulable | T2 | École, entreprise et club dans une seule vue |
| J35 | Audit du MVP et builds · **fait le 20 déc. 2026** (ADR 0032) : backlog MVP vérifié ligne à ligne (tout fait sauf les builds macOS, iOS, Linux), saisie « jeudi 18 h » corrigée, workflow CI Linux/macOS/Windows/iOS prêt pour le dépôt distant | X3, K2 | Grio prêt sur chaque plateforme |
| J36 | Partager vers Grio · **fait le 20 déc. 2026** (ADR 0033) : Grio dans le menu Partager d'Android (texte, liens), plugin lecture seule borné, feuille Note / À une note / Tâche, note privée « Contenu tiers », lien jamais ouvert | parité téléphone | Garder un lien ou un passage en deux taps |
| J37 | Accessibilité · **fait le 20 déc. 2026** (ADR 0034) : gris conformes AA (test de contraste sur tous les fonds), focus visible partout, cibles 44 px, contraste élevé et couleurs forcées du système, audit des écrans sans problème, déclaration dans À propos | qualité | Lisible par tous, en classe comme en bibliothèque |
| J38 | Mots écrits · **fait le 20 déc. 2026** (ADR 0035) : objectif en mots par semaine (activité ou cours), mots ajoutés pendant un focus seulement, texte collé exclu, « Séance de relecture » à zéro, compteur discret désactivable | productivité | Le roman, le mémoire, la dissertation avancent, mesurés sans surveillance |
| J39 | IA sobre · **fait le 20 déc. 2026** (ADR 0036) : réponses MCP compactes et élaguées, passages ciblés par question dans un budget de tokens, secrets masqués à la sortie, tokens estimés au journal, carte du code `docs/CONTEXTE.md` pour le développement | IA | Moins de données qui sortent, moins de coût, mêmes réponses |
| J40 | Recherche par le sens · **fait le 20 déc. 2026** (ADR 0037) : modèle Model2Vec téléchargé à la demande (empreintes vérifiées, int8, 150 Mo), Rust pur, 0,2 ms par texte sans GPU ; fusion mots + sens dans Notes, « Proche par le sens » avec le passage | IA locale | « énergie de la cellule » retrouve la note sur la mitochondrie, sans rien envoyer |

Ordre revu le 19 déc. 2026 après tes retours :
- les cours par défaut n'étaient qu'une démonstration ;
- la note de cours est l'action principale ;
- une note était rattachée à un cours au hasard ;
- copier-coller dans le Planning ;
- pas d'export `.ics` disponible ;
- toutes les notes et leurs liens dans un écran dédié.

## Prochaine action

Après J17 : retours de test sur appareils réels, navigateur de sources.
