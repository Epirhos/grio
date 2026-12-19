# ADR 0008 : assistant IA par MCP, en lecture seule et fermé par défaut

- Statut : accepté (J10, 20 déc. 2026)
- Décideurs : équipe Grio, avec l'avis du panel d'experts (dont le dev sécurité, l'expert IA et le juriste)

## Contexte
X1 : « mon assistant IA lit mes cours via MCP (lecture seule) ». Règles fixées :
- l'IA ne passe que par des outils MCP ;
- aucune commande générique ;
- notes privées jamais exposées ;
- mode examen ;
- journal d'accès visible ;
- contenu marqué.

Le panel a rejeté la première version et exigé 8 changements, tous appliqués ci-dessous.

## Décision
1. **Serveur MCP séparé** (`packages/mcp-server`, SDK officiel) :
   - transport stdio, lancé par l'assistant ;
   - **sans état** : chaque appel relit le coffre et les réglages ;
   - empaqueté par esbuild en un seul fichier `grio-mcp.js`, embarqué comme ressource de l'app.
   - Au MVP, il est lancé par Node. Plus tard : paquet `.mcpb` en un clic, puis binaire autonome.
2. **Grio ne parle jamais lui-même à une IA.** L'app ne gagne que 3 commandes étroites :
   - `journal_ia` : lecture plafonnée à 500 entrées et 2 Mo ;
   - `effacer_journal_ia` ;
   - `infos_mcp` : chemin du serveur et du coffre.
3. **Fermé par défaut (fail-closed)** :
   - réglages `ia` absents, incohérents ou sans `accepteLe` = accès coupé ;
   - mode examen en cours = accès coupé ;
   - en-tête YAML illisible = note privée ;
   - journal impossible à écrire = rien n'est transmis.
4. **Vue filtrée unique** (`VueIA`) : c'est elle seule qui produit les données, pour tous les outils.
   - Notes privées et cours non partagés : absents de la recherche, des liens et rétroliens, des tâches, des créneaux et des cartes.
   - Un lien vers une note invisible devient « note non partagée », même dans le texte, où le libellé `[[id|Titre]]` trahirait le titre.
   - Une dépendance vers une tâche cachée devient « tâche non partagée ».
   - Un créneau caché devient « occupé », sans titre, pour que le temps libre reste juste.
5. **Lecture du disque** :
   - id validé par `[A-Za-z0-9-]{1,64}` ;
   - fichiers ordinaires seulement, liens symboliques refusés ;
   - chemin réel vérifié dans le coffre ;
   - tailles plafonnées.
6. **Anti-injection** :
   - tout le contenu est rendu dans une enveloppe `<donnees-eleve-NONCE>` dont le nonce est aléatoire à chaque réponse ;
   - une balise de même forme dans le contenu est neutralisée ;
   - consigne explicite que c'est une donnée ;
   - plafonds : 20 000 caractères par note, 60 000 par réponse ;
   - aucun outil réseau ni d'écriture.
7. **Pédagogie** : `revisions_du_jour` ne renvoie que les questions. `reveler_reponse` est un outil séparé, journalisé, à appeler après la tentative de l'élève.
8. **Journal** : `acces-ia.jsonl` en ajout seul dans le coffre (date, outil, paramètres, résultat, ids), purgé après 30 jours, visible et effaçable dans Réglages.
9. **Information avant activation** :
   - ce qui sort de l'ordinateur et vers quel fournisseur ;
   - ce qui n'est jamais transmis ;
   - l'âge minimum fixé par chaque assistant ;
   - le risque de combiner Grio avec un assistant relié au web.
   Le mode examen est présenté comme un engagement personnel, pas comme un outil anti-triche.

## Conséquences
- \+ Le risque est contenu : un assistant ne voit qu'une vue filtrée, ne peut rien écrire, et chaque lecture laisse une trace.
- \+ Le même serveur servira le mode distant (V2) derrière OAuth.
- − Au MVP, il faut Node.js et un JSON à coller. Le panel le juge rédhibitoire pour 80 % des élèves : la priorité suivante est l'installation en un clic (`.mcpb`).
- − Pas de MCP sur mobile (ADR 0001).
- − Le rapprochement « interroger avant de révéler » repose sur l'assistant. On le guide (descriptions, prompts) sans pouvoir l'imposer.
