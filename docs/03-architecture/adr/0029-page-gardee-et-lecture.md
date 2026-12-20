# ADR 0029 — Garder une page hors ligne, mode lecture

- Statut : accepté — 20 déc. 2026 (J32)
- Backlog : S5

## Contexte

Pour un exposé ou un devoir, l'élève lit des articles en ligne et veut les retrouver sans réseau, proprement,
dans son coffre — sans faire entrer de contenu actif ni hostile dans Grio.

## Décision

1. **« Garder la page »** dans Sources (ordinateur). Comme la capture (ADR 0017) : jeton à usage unique, script lancé à la
   demande, réponse par une navigation `grio-page://` interceptée et annulée, **URL relue par Rust**.
2. **Extraction** dans la page : `article`, sinon `main`, sinon le bloc qui a le plus de paragraphes ; titres, paragraphes,
   listes, citations, code ; menus, pubs, cookies, formulaires, commentaires, scripts écartés ; pas d'image, pas de lien
   actif (le texte reste). Rust revalide : types connus, 2 000 blocs, 4 000 caractères par bloc, 110 000 au total.
3. **Markdown neutre** (`pageEnMarkdown`, cœur pur, testé) : une ligne par bloc ; caractères invisibles et bidi retirés ;
   syntaxe inerte (« ? » en tête → « _?_ » pour ne jamais créer de carte, `$`, `[[`, `==`, HTML échappés) ;
   en-tête « Source : titre (site · auteur · date) — gardée le … », lien d'origine http(s) seulement.
4. **Note privée par défaut**, badge « Contenu tiers » (champ `source:` de l'en-tête), rangée dans le cours de la note
   ouverte sinon « À ranger ». Jamais transmise à l'IA tant qu'elle reste privée ; exclue des exports de cours ;
   rappel des droits à l'export si l'élève la rend publique (copie privée : usage personnel, source citée).
5. **Mode lecture** sur toute note : « Lire », outils masqués, colonne de 68 caractères, interligne aéré ; « Quitter la
   lecture » visible et Échap (qui ne ferme pas la note). Surligner (Ctrl Maj H) reste possible.

## Plus tard

« Partager vers Grio » sur Android, images en option, liens Markdown http(s) (ouverts dans Sources), doublons par adresse,
rafraîchir une page gardée.
