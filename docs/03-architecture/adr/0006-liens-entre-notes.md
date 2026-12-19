# ADR 0006 : liens entre notes `[[id|Titre]]` et index local

- Statut : accepté
- Date : 20 décembre 2026

## Contexte
J7 relie les notes entre elles (backlog N7) : rétroliens, liens sortants, carte des liens, recherche (N6, Ctrl K). Deux contraintes s'opposent :
- **robustesse** : un lien ne doit pas se casser quand la note visée est renommée, d'autant que son titre peut changer seul (le titre est facultatif et vient alors de la première ligne) ;
- **lisibilité** : le fichier `.md` doit rester lisible hors de Grio (ADR 0005).

## Décision
- **Format écrit par Grio** : `[[id|Titre au moment du lien]]`.
  - L'id fait foi. Le libellé affiché vient **toujours** du titre actuel de la note visée.
  - Le texte après `|` sert de **repli** : il reste lisible dans un autre éditeur, et il s'affiche si la note visée n'existe plus.
- **Forme tapée à la main** : `[[Titre]]`, reconnue aussi.
  - Elle est résolue par titre normalisé (sans accents, sans casse, espaces réduits).
  - Si deux notes ont le même titre, la plus récente gagne.
  - Cette forme est utile pour les fichiers écrits hors de Grio.
- **Cible absente** :
  - Note supprimée : pastille grise « Note supprimée », jamais rouge, et le libellé de repli reste dans le fichier.
  - Titre inconnu : la pastille propose « Créer la note ».
- **Dans l'éditeur** :
  - Le lien est un nœud TipTap inline atomique (`lienNote`), lu et écrit en Markdown par un tokenizer dédié (`@tiptap/markdown`, `markdownTokenizer` / `renderMarkdown`).
  - On le crée par le bouton « Lier » (stylet et tactile : sélectionner un texte puis « Lier »), ou par le raccourci `[[`.
- **Index** : `IndexNotes` dans `@grio/core`, logique pure, en mémoire, **incrémental**.
  - Seule une note dont le titre ou le texte a changé est réanalysée.
  - Il sert la recherche (sans accents, tous les mots), les rétroliens avec leur phrase de contexte, les liens sortants et le graphe.
  - Budget : moins de 50 ms pour une frappe sur 2 000 notes (test automatique).
  - Rien n'est écrit sur le disque : l'index se reconstruit au lancement à partir du coffre.
  - Le futur outil MCP `chercher_notes` (lecture seule) utilisera ce même index.

## Conséquences
- Renommer une note ne réécrit aucun fichier : les liens suivent l'id. Le libellé de repli peut vieillir dans les fichiers ; c'est accepté, car il sert seulement de repli.
- Un fichier ouvert dans un autre éditeur montre `[[k3f…|Suites]]` : l'id est visible mais court, et le titre reste lisible.
- **Contenu manuscrit** (à venir) : l'encre n'est pas cherchable tant qu'il n'y a pas de reconnaissance d'écriture. L'écran Notes le dira honnêtement (« contenu manuscrit non cherchable ») dès que l'encre arrivera.
- Les « mentions non reliées » existent dans `@grio/core`, mais ne sont pas affichées en J7 : risque de faux positifs sur les titres courts, et coût de calcul. Elles sont reportées.
