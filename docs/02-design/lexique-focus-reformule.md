# Lexique vivant, focus et « reformule d'abord » (J12)

Panel d'experts : verdict « oui, à condition de réduire le périmètre ». Les 9 changements obligatoires sont appliqués, détaillés ci-dessous.

## Lexique vivant (N5)
- **Définir un terme** : dans une note, sélectionne-le puis clique « Définir ». Une ligne `Terme := ` apparaît sous le paragraphe ; tape la définition. On peut aussi écrire la ligne directement.
- **Partout ailleurs**, le terme est souligné en pointillé discret, et sa bulle montre la définition et « Voir dans ‹ note › ».
  - Souris : survol. Doigt : appui. Stylet : appui long, pour ne pas gêner l'écriture.
- **Notes › Lexique** : tous les termes, par cours, avec recherche.
  - « Réviser ce terme » en fait une carte.
  - « Ne plus souligner » masque un terme, et « Souligner à nouveau » l'annule.
- **Bruit évité**
  - Seuls les termes de 4 lettres ou plus, ou les sigles (TCP, ADN), sont soulignés.
  - Rien n'est souligné dans la note qui définit le terme.
- Syntaxe et raisons : [ADR 0010](../03-architecture/adr/0010-lexique-syntaxe-definition.md).
- N4 (notions et rétroliens) est couvert par les liens `[[…]]` et le panneau « Renvoient ici » du jalon J7.

## Mode focus avec parking des idées (X2)
- **Lancer un bloc** : « Commencer · focus 25 min » dans Aujourd'hui, ou « Focus » sur une tâche. La durée passe à 50 ou 90 min pendant les 2 premières minutes.
- **Écran épuré** : la tâche, un arc qui se remplit, et « Il reste environ N min » pour les lecteurs d'écran. Pas de secondes qui défilent.
- **Noter une idée** : « Une idée ? » ou la touche **i**, une ligne, puis Entrée. L'idée est enregistrée tout de suite.
  - La touche est une lettre seule, sans modificateur : aucun conflit avec les claviers de saisie (IME) ni avec le système.
- **Fiabilité** : le temps se calcule depuis l'heure de début enregistrée. Il reste juste si Android met l'app en arrière-plan, et même après un redémarrage.
- **Fin du bloc**, ou arrêt plus tôt, sans reproche :
  - les minutes s'ajoutent au temps passé sur la tâche ;
  - les idées notées pendant le bloc sont rappelées ;
  - une phrase « Où tu en es ? » aide à reprendre la fois suivante.
- **Les idées** restent dans Aujourd'hui › « Mises de côté », avec « En tâche » ou « Effacer ».
- Aucun blocage d'applications, aucune série à entretenir.

## Reformule d'abord (M2)
- **Quand Grio le propose** : une fois par jour et par cours au plus, en ouvrant une note de ce cours dans les 24 h qui suivent un créneau. Bandeau « Avant de relire : résume ce cours en 3 phrases, sans regarder », avec « Essayer » ou « Plus tard ».
- Le bouton « Reformuler » de la barre de la note est toujours disponible.
- **Pendant l'écriture, la note est cachée.** Sinon, ce n'est plus de la mémoire (effet de génération, rappel libre).
- **Ensuite**
  - Le résumé et la note sont côte à côte.
  - Grio signale, sans IA, les notions de la note qu'il ne retrouve pas : titres, mots en gras, termes définis.
  - La formulation est honnête : « **Pas retrouvé mot pour mot** : … Si tu l'as dit autrement, ça compte : à toi de juger. »
  - La comparaison tolère les accents, les pluriels et les variantes (« contrôle » / « contrôlée »).
- **Garder le résumé** : c'est l'élève qui choisit. « Ajouter à la fin de la note » l'ajoute en citation datée, sinon « Ne pas garder ».

## Reporté (« Plus tard »)
- Tri guidé des idées en fin de bloc, et pause proposée.
- Son doux en fin de bloc.
- Raccourci configurable.
- Définition de référence quand un terme en a deux.
- Résumé au stylet conservé en encre, puis reconnaissance d'écriture locale.
- Cartes en lot depuis les notions non retrouvées.
- Bloc de reformulation repliable.
