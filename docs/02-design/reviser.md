# Réviser (J9)

**Tes notes deviennent tes révisions.** Une carte, c'est une question que l'élève écrit dans sa note. Grio la lui repose au moment où il est sur le point de l'oublier (algorithme FSRS-5, rétention visée 90 %).

## Créer une carte
- **Dans l'éditeur, bouton « Question »** (souris, doigt, stylet) :
  - avec une sélection : une ligne « ? » apparaît au-dessus du paragraphe, le curseur y attend la question, et le paragraphe reste en place pour servir de réponse ;
  - sans sélection : la ligne courante devient une question.
- **À la main** : `? Question`, puis la réponse en dessous ; ou `? Question :: Réponse`.
- **Carte sans réponse** : elle est marquée « à compléter » et n'est jamais proposée en révision.

Pourquoi l'élève écrit-il la question lui-même ? Formuler, c'est déjà apprendre (effet de génération). L'IA pourra plus tard proposer des questions, toujours à valider.

## Réviser
- **Aujourd'hui** affiche « Réviser · 7 cartes · ≈ 1 min ». La durée est la médiane réelle de l'élève, 10 s par carte au départ.
- **File du jour** :
  - les cartes dues, puis au plus 10 nouvelles par jour (réglable : 5, 10, 20 ou 30) ;
  - les **cours sont mélangés**, ce qui aide à retenir (interleaving) ;
  - le jour commence à 4 h : réviser à 1 h du matin compte pour la veille.
- **Retard** : au plus 200 cartes dues par jour, le reste s'étale. Le message dit « On reprend doucement : 40 aujourd'hui, les 240 autres les jours suivants ». Pas de « 280 en retard ».
- **Séance** :
  1. La question, puis un champ **« Ta réponse »**, facultatif, au clavier ou au stylet : écrire avant de voir.
  2. **Voir la réponse** (Espace). La réponse de l'élève s'affiche **à côté** de celle de la note.
  3. **Oublié · Difficile · Bien · Facile** (touches 1 à 4), chaque bouton affichant le prochain délai (« dans 3 j »). Sur téléphone : 2 × 2 boutons de 56 px.
  4. Une carte oubliée revient une fois en fin de séance.
- **Carte longue** (plus de 5 lignes) : une remarque neutre, « la découper en plusieurs questions aide à retenir ».
- **Fin** : un bilan neutre, « 7 cartes révisées. Prochaine révision demain. » **Pas de série, pas de flamme, pas de culpabilité.**

## Données
Voir l'[ADR 0007](../03-architecture/adr/0007-cartes-et-journal-de-revision.md) :
- le texte des cartes est dans le Markdown ;
- la mémoire est dans un journal en ajout seul, fusionnable entre appareils ;
- une question retouchée garde son historique.

Conception jugée par le panel d'experts : les 9 changements obligatoires sont appliqués.

**Reportés** :
- cartes à trous ;
- questions proposées par l'IA via MCP ;
- pause d'un cours ou mode vacances ;
- paquets partagés par un prof ;
- poids FSRS personnalisés ;
- statistiques de rétention bienveillantes.
