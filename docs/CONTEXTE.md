# Contexte du code (généré)

Carte pour reprendre le projet sans tout relire : `node scripts/contexte.mjs` la régénère. Règles : CLAUDE.md ;
décisions : docs/03-architecture/adr/ ; priorités : docs/01-produit/backlog-mvp.md ; vérifier : `npm test` + `npm run typecheck`.
Lire d'abord ce fichier, puis seulement les modules concernés ; les tests (packages/*/test) servent de spécification.

## packages/core/src

- `abonnement.ts` — Abonnement à un emploi du temps (J15, ADR 0013) : logique pure.
- `agendas.ts` — Agendas (T2, J34, ADR 0031) : d'où vient un créneau.
- `apparence.ts` — Identité et personnalisation (J14) : encres, teintes, ambiances et trame.
- `budget.ts` — Budget de contexte (J39, ADR 0036) : ce que Grio confie à un assistant IA doit être court, ciblé et sûr.
- `capture.ts` — Capture depuis n'importe où (J19, ADR 0016) : décider ce que devient une ligne tapée, et ranger les idées dans une seule note par jour (pas une not…
- `cartes.ts` — Cartes de révision tirées des notes (J9).
- `coffre.ts` — Format du coffre local : chaque note est un fichier Markdown lisible par n'importe quel éditeur (Obsidian, VS Code, Bloc-notes), avec un en-tête YA…
- `contexte.ts` — (sans en-tête)
- `durees.ts` — Durées personnelles (P4, J30, ADR 0027) : facteur réel / estimé par type de tâche, appris des tâches faites.
- `echauffement.ts` — Échauffement avant un cours (P5, J28, ADR 0025) : 3 questions du cours, non notées, proposées autour du début du créneau.
- `encre.ts` — Encre (J13, ADR 0011) : géométrie pure des traits, sans interface.
- `export.ts` — Exporter (J22, ADR 0019) : Markdown portable, encre en SVG autonome, nom de fichier sûr, zip.
- `formules.ts` — Formules LaTeX dans les notes (J18, ADR 0015) : repérage pur, sans rendu.
- `fsrs.ts` — FSRS-5 (Free Spaced Repetition Scheduler), poids par défaut, calcul local.
- `fusion.ts` — Transfert entre appareils sans serveur (J11, ADR 0009).
- `horloge.ts` — Horloge logique hybride (HLC) : un horodatage par modification, comparable entre appareils même si leurs horloges sont décalées (ADR 0009).
- `ics.ts` — Lecture d'un calendrier iCalendar (.ics, RFC 5545) : export d'emploi du temps (CESI, Moodle, Google, Outlook).
- `index.ts` — (sans en-tête)
- `lecture.ts` — Page gardée hors ligne (S5, J32, ADR 0029) : blocs lisibles extraits d'une page web → Markdown neutre.
- `lexique.ts` — Lexique vivant (J12) et « reformule d'abord ».
- `liens.ts` — Liens entre notes (J7) : `[[id|Titre affiché]]` (forme écrite par Grio, survit aux renommages) ou `[[Titre]]` (forme tapée à la main, résolue par t…
- `maitrise.ts` — (sans en-tête)
- `model.ts` — Modèle de données de Grio.
- `mots.ts` — Mots écrits (A4, J38, ADR 0035) : compte des mots d'une note et des mots ajoutés pendant une séance.
- `partage.ts` — « Partager vers Grio » (J36, ADR 0033) : texte reçu d'une autre appli (lien, passage, message) → Markdown neutre.
- `pauses.ts` — Sites en pause pendant un focus (S4, J33, ADR 0030) : liste personnelle, seulement dans Sources, contournable.
- `placement.ts` — Planificateur honnête : place le travail d'une tâche dans le temps libre avant son échéance.
- `planche.ts` — Planche (A5, J42, ADR 0039) : surface libre attachée à une note, pour relier les idées.
- `planning.ts` — (sans en-tête)
- `publications.ts` — Publications (A3, J41, ADR 0038) : calendrier de contenu d'une activité, de l'idée à la publication, un rang par compte.
- `rangement.ts` — Où ranger une note ? Grio ne devine qu'à coup sûr, et propose sinon.
- `rappels.ts` — Rappels bienveillants (J21, ADR 0018) : quoi rappeler, quand, et lesquels garder.
- `revue.ts` — Revue de la semaine (C3, J23, ADR 0020).
- `saisie.ts` — Saisie rapide : une seule ligne, Grio comprend le reste.
- `semaineType.ts` — Semaine type (R3, J24, ADR 0021) : enregistrer une semaine, l'appliquer sur plusieurs semaines, une sur deux ou en alternance A/B.
- `sens.ts` — Recherche par le sens (J40, ADR 0037) : logique pure.
- `sources.ts` — Sources (J20, ADR 0017) : adresses, mots-clés du lanceur et citations.
- `surlignage.ts` — Surlignage → question (P6, J27, ADR 0024).
- `taches.ts` — Tâches (J8) : sous-tâches en arbre, avancement, dépendances, groupes par échéance.
- `transfert.ts` — Archive de transfert « .grio » (J11, ADR 0009) : un fichier JSON (pas de zip, donc aucun chemin à extraire), versionné, chiffré par défaut (Argon2i…

## packages/mcp-server/src

- `bin.ts` — (sans en-tête)
- `disque.ts` — Lecture du coffre par le serveur MCP : lecture seule, fermée par défaut.
- `enveloppe.ts` — Anti-injection : tout ce qui vient du coffre (texte, titres, noms de cours) est rendu dans une enveloppe balisée par un identifiant aléatoire propr…
- `index.ts` — (sans en-tête)
- `journal.ts` — Journal d'accès de l'assistant : `acces-ia.jsonl` dans le coffre, en ajout seul, purgé après 30 jours.
- `outils.ts` — Catalogue des outils MCP de Grio (docs/03-architecture/connecteur-mcp.md).
- `reglages.ts` — Réglages « Assistant IA », rangés dans grio.json sous `ia` (ADR 0008).
- `serveur.ts` — Serveur MCP de Grio : lecture seule, sans état (chaque appel relit le coffre et les réglages).
- `vue.ts` — Ce que l'assistant a le droit de voir, et rien d'autre (pur, testable).

## apps/grio/src

- `App.tsx` — (sans en-tête)
- `bilan/CeQueJeSais.tsx` — « Ce que je sais » (P7, J29, ADR 0026) : maîtrise par notion (une note), jamais le temps passé.
- `capture/FenetreCapture.tsx` — Fenêtre de capture (J19, ADR 0016) : une ligne, une bascule visible Idée / Tâche.
- `capture/Fermeture.tsx` — Fermer la fenêtre (J19) : par défaut, Grio se ferme vraiment.
- `capture/ReglagesCapture.tsx` — Réglages › Capture rapide (J19, ordinateur) : raccourci, arrière-plan, astuce Linux.
- `capture/useCaptures.ts` — Fenêtre principale (J19) : lit la file de capture au lancement et à chaque capture, revalide chaque ligne, crée la tâche ou ajoute l'idée à la note…
- `composants/ARanger.tsx` — Boîte « À ranger » : les notes prises sans cours.
- `composants/Annonce.tsx` — (sans en-tête)
- `composants/Apparence.tsx` — Réglages › Apparence (J14, ADR 0012).
- `composants/AssistantIA.tsx` — Réglages « Assistant IA » (J10, ADR 0008).
- `composants/Atelier.tsx` — Atelier « Chez moi » (J43, ADR 0040) : toute la personnalisation sur un écran, avec un aperçu en direct.
- `composants/BulleDefinition.tsx` — Bulle du lexique : la définition d'un terme souligné, et d'où elle vient.
- `composants/ChoixNote.tsx` — Choisir une note : recherche instantanée (sans accents), flèches + Entrée, « Créer la note ».
- `composants/Coquille.tsx` — (sans en-tête)
- `composants/Couverture.tsx` — Couverture d'Aujourd'hui (J43, ADR 0040) : la trame de l'élève en grand, son prénom, sa devise, son tampon.
- `composants/CreationEnLigne.tsx` — Créer un cours ou une activité sans fenêtre : un champ s'ouvre dans la liste.
- `composants/EnteteEspace.tsx` — En-tête d'un cours ou d'une activité, modifiable sur place : - le nom se modifie en le touchant ; - la pastille ouvre le nuancier (12 teintes) ; - …
- `composants/FicheTache.tsx` — Fiche d'une tâche : tout se modifie sur place, sans « Enregistrer ».
- `composants/Focus.tsx` — Mode focus avec parking des idées (J12, X2).
- `composants/ImportIcs.tsx` — Importer un emploi du temps (.ics).
- `composants/LienNote.ts` — Lien vers une note dans l'éditeur (ADR 0006).
- `composants/RangerDans.tsx` — « Ranger dans » : tous les cours et activités en une rangée, les plus probables d'abord (en cours → prochain → dernier → utilisé cette semaine : rè…
- `composants/Reformuler.tsx` — « Reformule d'abord » (J12, M2) : rappel libre avant de relire.
- `composants/Reglages.tsx` — Réglages, volontairement courts : la journée de travail (utilisée par « Placer pour moi ») le thème et l'accès d'un assistant IA (lecture seule, dé…
- `composants/ReglagesAgendas.tsx` — Réglages · Agendas (J34, ADR 0031) : renommer, recolorer, retirer.
- `composants/SaisieRapide.tsx` — Ajouter : une seule ligne pour une tâche ou un créneau.
- `composants/SiAlors.tsx` — « Si… alors » sur la fiche (C4, J31, ADR 0028).
- `composants/SousTaches.tsx` — Sous-tâches en arbre (3 niveaux au plus).
- `composants/SuiviAbonnements.tsx` — Emplois du temps suivis par lien (J15) : une ligne discrète par abonnement, sous l'en-tête du Planning.
- `composants/TacheLigne.tsx` — (sans en-tête)
- `composants/Tampon.tsx` — Tampon (J43) : une marque dessinée au stylet (ou au doigt, à la souris) pour la couverture.
- `composants/TermesLexique.ts` — Lexique vivant dans l'éditeur (J12, N5) : chaque terme défini ailleurs est souligné en pointillé.
- `composants/Trame.tsx` — La trame de l'élève (J14) : son sergé unique, tissé depuis une graine.
- `composants/Transfert.tsx` — Transférer entre appareils (J11, ADR 0009) : une archive .grio, chiffrée par défaut, importée et FUSIONNÉE sans rien écraser.
- `composants/communs.tsx` — (sans en-tête)
- `composants/icones.tsx` — Icônes d'espace (J43, ADR 0040) : une liste fermée de pictogrammes sobres, chacun avec un nom français.
- `donnees/demo.ts` — Données de démonstration, calées sur la semaine en cours.
- `donnees/temps.ts` — Heures locales de l'appareil.
- `durees/durees.tsx` — Durées personnelles (P4, J30, ADR 0027).
- `echauffement/Echauffement.tsx` — Échauffement avant un cours (P5, J28, ADR 0025) : 3 questions du cours, non notées, 15 min avant à 5 min après le début du créneau.
- `ecriture/ecriture.tsx` — Mots écrits pendant un focus (A4, J38, ADR 0035).
- `encre/VueBlocEncre.tsx` — Vue d'un bloc d'encre (J13).
- `encre/extension.ts` — Bloc d'encre (J13, ADR 0011) : un bloc de code clôturé « grio-encre » rendu par une vue dédiée.
- `etat/abonnements.ts` — Abonnements iCal côté app (J15, ADR 0013) : récupération par la commande native, actualisation au lancement puis toutes les 6 h, état propre à l'ap…
- `etat/apparence.ts` — Applique l'apparence (J14, ADR 0012) à la racine du document, uniquement par variables CSS : aucun composant ne contient de couleur.
- `etat/fiche.tsx` — Ouvrir la fiche d'une tâche depuis n'importe quel écran.
- `etat/fichiers.ts` — Choisir où écrire / quoi lire, pour l'archive de transfert.
- `etat/index.ts` — Index des notes partagé par toute l'app (ADR 0006) : une seule instance, mise à jour de façon incrémentale à chaque changement des notes.
- `etat/lexique.ts` — Index du lexique partagé par toute l'app (J12) : mis à jour de façon incrémentale.
- `etat/magasin.tsx` — (sans en-tête)
- `etat/memoire.ts` — Cartes de toutes les notes et leur état de mémoire (rejoué depuis le journal).
- `etat/stockage.ts` — Où vivent les données.
- `etat/types.ts` — (sans en-tête)
- `export/DialogueExport.tsx` — Exporter : deux boutons, un clic (PDF ou Markdown) ; les options sont repliées.
- `export/Impression.tsx` — Rendu d'impression (PDF) : notes en lecture seule avec les mêmes extensions que l'éditeur (formules, tableaux, encre vectorielle), page de garde po…
- `export/exporter.ts` — Exporter (J22, ADR 0019) : Markdown portable (ou zip avec les dessins), et PDF par l'impression.
- `formules/EditeurFormule.tsx` — Saisie d'une formule (J18) : code LaTeX à gauche, résultat en direct, aides pour lycéens.
- `formules/TexteFormules.tsx` — Texte court (question, réponse de carte) avec ses formules rendues (J18).
- `formules/extension.ts` — Formules et tableaux dans l'éditeur (J18, ADR 0015).
- `main.tsx` — (sans en-tête)
- `navigation.ts` — (sans en-tête)
- `partage/Partage.tsx` — « Partager vers Grio » (J36, ADR 0033) : feuille courte à l'arrivée d'un partage Android.
- `pieces/ReglagesPhotos.tsx` — (sans en-tête)
- `pieces/extension.ts` — Image Markdown standard (`![alt](pieces/<id>.jpg)`) affichée depuis le coffre : le chemin reste portable dans le fichier ; à l'écran, une URL `blob…
- `pieces/pieces.ts` — Photos du tableau (J26, ADR 0023).
- `planche/Planche.tsx` — Planche (A5, J42, ADR 0039) : surface libre d'une note pour relier les idées.
- `planche/png.ts` — Export PNG d'une planche (J42) : dessin direct sur un canvas, sans capture du DOM.
- `publications/Publications.tsx` — Publications d'une activité (A3, J41, ADR 0038) : de l'idée à la publication, un rang par compte.
- `rappels/Rappels.tsx` — Rappels (J21) : proposition unique après la première tâche datée, et section Réglages.
- `rappels/reglages.ts` — Réglages des rappels (J21) : propres à l'appareil (la permission système l'est aussi).
- `rappels/useRappels.ts` — Programme les rappels (J21, ADR 0018).
- `revue/Revue.tsx` — Revue de la semaine (C3, J23, ADR 0020) : d'abord ce qui est fait, puis ce qui est à replacer, puis la semaine suivante.
- `revue/reglages.ts` — Réglages de la revue (propres à cet appareil) et semaines déjà revues.
- `sens/sens.tsx` — Recherche par le sens (J40, ADR 0037).
- `sources/ChoixMoteur.tsx` — Premier usage : choisir son moteur, sans option présélectionnée (Qwant, Ecosia, DuckDuckGo, Google).
- `sources/DialogueCitation.tsx` — Citer un passage (S2) : aperçu modifiable, puis insertion dans la note.
- `sources/PanneauSources.tsx` — Panneau Sources (J20, ADR 0017) : un site à côté de la note, sur ordinateur.
- `sources/ReglagesSources.tsx` — Réglages › Sources (J20) : moteur de recherche, effacer les données de navigation.
- `sources/etat.ts` — Sources (J20) : état du panneau, partagé par la note, le lanceur et les réglages.
- `sources/pauses.tsx` — Sites en pause pendant un focus (S4, J33, ADR 0030).
- `sources/resoudre.ts` — Ce que l'élève tape (adresse, mot-clé, recherche) → page à ouvrir.
- `surlignage/Surlignage.tsx` — (sans en-tête)
- `vues/Aujourdhui.tsx` — (sans en-tête)
- `vues/Classeur.tsx` — (sans en-tête)
- `vues/Espace.tsx` — (sans en-tête)
- `vues/Lexique.tsx` — Lexique (J12, N5) : tous les termes définis (« Terme := définition »), par cours.
- `vues/Note.tsx` — (sans en-tête)
- `vues/Notes.tsx` — Toutes les notes (J7, N6 + N7) : un intercalaire du Classeur.
- `vues/Planning.tsx` — (sans en-tête)
- `vues/PremiersPas.tsx` — Premier lancement : Grio est vide.
- `vues/Reviser.tsx` — Réviser (J9) : les questions « ? » des notes deviennent des cartes, planifiées par FSRS-5.
- `vues/SemaineType.tsx` — Semaine type (R3, J24, ADR 0021) : enregistrer la semaine affichée, l'appliquer à partir d'un lundi, une sur deux ou en alternance A/B.
- `vues/Taches.tsx` — Toutes les tâches principales, groupées par échéance.
- `vues/editionPlanning.ts` — Planning à la main (J6) : historique d'annulation et geste de glisser.

## apps/grio/src-tauri/src

- `agenda.rs` — Abonnement à un emploi du temps (J15) : récupère un calendrier iCal par son lien.
- `capture.rs` — Capture depuis n'importe où (J19, ADR 0016) — ordinateur seulement.
- `coffre.rs` — Coffre local : `grio.json` (espaces, créneaux, tâches, vues) et `notes/<id>.md`.
- `extension.rs` — Extension de bureau de l'assistant (J16, ADR 0014).
- `ia.rs` — Assistant IA (ADR 0008) : l'app ne parle jamais à une IA.
- `lib.rs` — Point d'entrée de Grio, partagé par l'ordinateur et le mobile.
- `main.rs` — Pas de console en plus de la fenêtre sous Windows, en version publiée.
- `pieces.rs` — Pièces jointes du coffre (J26, ADR 0023) : photos du tableau dans `pieces/<id>.jpg`.
- `sens.rs` — Recherche par le sens (J40, ADR 0037) : modèle d'embeddings statique Model2Vec (potion-multilingual-128M, MIT), en Rust pur.
- `sources.rs` — Sources (J20, ADR 0017) — ordinateur seulement.
