# ADR 0024 — Un surlignage peut devenir une question

- Statut : accepté — 20 déc. 2026 (J27)
- Backlog : P6

## Contexte

Surligner seul aide peu à retenir (Dunlosky et al., 2013) ; ce qui compte, c'est la question qu'on en tire.
Les élèves surlignent quand même, beaucoup : Grio transforme ce geste en carte de révision.

## Décision

1. **Surligneur** : bouton « Surligner » (Ctrl Maj H, ou une sélection au stylet), format Markdown `==texte==`
   (lisible par Obsidian, Typora). **Une seule teinte** (jeton `--surligne`, contrôlé en clair et en sombre), pas de palette.
2. **Bulle au clic ou au tap** dans un surlignage, jamais au survol ; boutons de 44 px.
   - « **Je formule la question** » en premier (effet de génération) : une ligne « ? » au-dessus du paragraphe, qui devient la réponse.
   - « **Texte à trous** » : `? <phrase où le surligné devient ……> :: <surligné>` sous le paragraphe. La phrase est coupée
     à sa limite (ou fenêtre de 200 caractères coupée aux espaces, marquée « … ») ; le texte est nettoyé (une ligne,
     pas de « :: », pas de « ? » en tête). Si le surligné dépasse 60 % de la phrase, le texte à trous est refusé : on formule.
   - Chaque création est **un seul Ctrl Z**. « Enlever le surlignage » à côté.
3. **Lien carte ↔ surlignage sans identifiant caché** : une carte de la note dont la réponse contient le surligné, ou
   lui ressemble (bigrammes ≥ 0,6), compte comme sa question. Le lien tient aux retouches légères et le fichier reste du
   Markdown pur. La bulle propose alors « Voir la question ».
4. **Liste « Surlignages · n sans question »** sous la note, un bouton par ligne, sans action groupée (traitement après le cours).
5. Le surlignage reste visible à la révision (`<mark>` dans la réponse), à l'export Markdown et au PDF.

## Écarté

- Plusieurs couleurs : plus de décisions, aucun gain d'apprentissage prouvé.
- Questions proposées automatiquement par l'IA : plus tard, à la demande, proposées puis validées une à une.
