# Grio : notice de confidentialité (brouillon, phase 0)

Version lisible par un élève, ses parents et un établissement. À faire relire par un juriste avant toute diffusion publique.

## En une phrase
Tout ce que tu écris dans Grio reste **sur ton appareil**. Grio n'a pas de compte, pas de serveur et ne mesure pas ton usage.

## Ce que Grio enregistre, et où
- **Où** : dans le dossier de l'app sur ton appareil (Windows : `%APPDATA%\app.grio\coffre`).
- **Tes notes** : un fichier Markdown par note, lisible avec n'importe quel éditeur. L'en-tête contient :
  - le titre ;
  - le cours ou l'activité ;
  - les dates de création et de modification ;
  - le créneau pendant lequel la note a été prise.
- **Le reste** (cours, activités, créneaux, tâches, vues, préférences) : un seul fichier, `grio.json`.

## Ce que Grio calcule, sans rien garder de plus
- **Ordre des cours proposés pour ranger une note** (« Ranger dans »), selon une règle fixe :
  1. le cours en cours ;
  2. le prochain cours ;
  3. le dernier cours ;
  4. les cours utilisés ces 7 derniers jours.
- Ce calcul utilise seulement ton Planning et les dates de tes notes. Il est refait à chaque fois, sur l'appareil, et **aucun historique d'usage n'est stocké à part**.
- **Planificateur, équilibre de la semaine, objectifs** : même principe, calculés sur l'appareil à partir de ton Planning.

## Ce que Grio ne fait pas
- Pas de compte, pas d'adresse e-mail demandée.
- Pas de publicité, pas de revente de données, pas de traceur.
- Pas de télémétrie ni de statistiques d'usage envoyées.
- **Pas d'accès réseau pour tes données.** Un import `.ics` est un fichier que tu choisis. L'abonnement par lien, quand il arrivera, ne contactera que l'adresse que tu donnes.

## Assistant IA (via MCP, désactivé par défaut)
- Grio n'appelle aucune IA. Si tu l'actives (Réglages › Assistant IA), un assistant que tu as installé peut **lire** les cours que tu choisis, sans rien pouvoir modifier.
- Ce qu'il lit part chez **son** fournisseur, selon les conditions de celui-ci (dont l'âge minimum) : Grio te le dit avant l'activation.
- Les notes marquées « Privée » et les cours non partagés ne lui sont jamais transmis.
- Chaque lecture est notée dans `acces-ia.jsonl`, dans ton coffre, visible et effaçable dans Grio, purgée après 30 jours.
- Le mode examen coupe l'accès pendant une durée choisie.
- Plus tard, toute écriture de l'assistant sera une **proposition** que tu valides.

## Élèves mineurs
Grio ne collecte aucune donnée personnelle sur un serveur : il n'y a donc rien à autoriser pour un parent. Un parent ou un établissement peut vérifier ce qui est stocké en ouvrant simplement le dossier du coffre.

## Tes droits
Tes données sont des fichiers à toi. Pour les **voir**, les **copier** ou les **supprimer**, il suffit d'ouvrir, copier ou effacer le dossier du coffre. Avant de désinstaller Grio, copie ce dossier si tu veux garder tes notes.
