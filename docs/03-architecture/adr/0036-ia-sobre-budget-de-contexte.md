# ADR 0036 — IA sobre : budget de contexte, secrets masqués, modèle local léger

- Statut : accepté — 20 déc. 2026 (J39)

## Contexte

Demande : économiser les tokens sans perdre en qualité, dans le développement comme dans l'app, qui peut être
branchée à une IA serveur (Claude, GPT, Mistral, Gemini) ou locale (Ollama, LM Studio) ; et, si c'est utile et
optimisable, livrer un modèle très léger qui répond en moins d'une seconde sur un PC sans carte graphique avec moins de 8 Go.

Rappel d'architecture (ADR 0008) : Grio ne parle jamais lui-même à une IA. L'assistant de l'élève lit le coffre par les
outils MCP, en lecture seule, s'il est activé (désactivé par défaut). Les tokens se jouent donc dans **ce que renvoient
les outils**, et c'est aussi là que se joue la confidentialité.

## Décision

### Dans l'app (J39, fait)

1. **JSON compact et élagué** : sans indentation, sans champs vides ou nuls (`elaguer`). Indentation et clés vides retirées de chaque
   réponse, sans perte d'information.
2. **Passages ciblés** : `lire_note(id, question?, budget?)`. Une note courte arrive entière. Une note longue n'envoie que
   les passages utiles à la question (BM25 sur les paragraphes, titre de section compris), dans le budget (3 000 tokens
   par défaut, de 300 à 12 000), avec son sommaire et le nombre de passages omis. L'assistant peut redemander.
   Qualité préservée : le sommaire dit ce qui manque, rien n'est résumé ni réécrit.
3. **Secrets masqués à la sortie** (`masquerSecrets`, appliqué à toute chaîne avant l'enveloppe) : clés et jetons, mots de
   passe, IBAN, cartes (Luhn), e-mails et téléphones (souvent ceux d'autres personnes). S'ajoute aux notes privées et aux
   cours non partagés, déjà invisibles. Le filtre est dans le serveur MCP, seul point de sortie : il ne dépend pas de l'assistant.
4. **Tokens estimés au journal** (« ~620 tokens », à ±15 % : 3,5 caractères par token en français), affichés discrètement
   dans « Ce que l'assistant a lu ». On ne met pas de compteur ailleurs : pas de chiffres partout.
5. **Descriptions d'outils stables** : le préfixe identique d'un appel à l'autre profite du cache de prompt des fournisseurs.
6. **`fusionRRF`** prête pour la recherche hybride (mots + sens) du point 9.

### Dans le développement (J39, fait)

7. `docs/CONTEXTE.md` : carte du code d'environ 4 000 tokens, générée depuis l'en-tête de chaque module
   (`node scripts/contexte.mjs`, à relancer à chaque jalon). CLAUDE.md demande de la lire d'abord, puis seulement les
   fichiers concernés. Les tests servent de spécification ; les ADR restent courts.

### Modèle local (J40 : voir ADR 0037, qui remplace e5-small par Model2Vec après mesures)

8. **Pas de LLM génératif livré.** En dessous d'une seconde sur CPU avec moins de 8 Go, un modèle génératif est soit trop
   lent soit trop faible. Ollama ou LM Studio restent utilisables par MCP s'ils sont déjà installés.
9. **Un modèle d'embeddings multilingue** (multilingual-e5-small, licence MIT, int8, environ 120 Mo, 10 à 30 ms par
   phrase sur CPU) : recherche par le sens, liens suggérés, doublons de cartes, rangement d'une capture. **Téléchargé à
   la demande**, depuis une adresse fixe, avec une empreinte SHA-256 vérifiée. L'app reste complète sans lui (BM25).
   Recherche hybride BM25 + sens, fusionnée par RRF.

## Écarts au panel, documentés

- « Aperçu exact avant chaque envoi » : le protocole MCP est tiré par l'assistant. Bloquer chaque lecture en attendant
  un clic casserait l'usage. On montre à la place, après coup, chaque lecture, ses éléments et ses tokens, et l'élève peut
  couper l'accès (mode examen) ou ne partager que certains cours.
- « Consentement parental avant 15 ans, clé personnelle » : Grio ne détient aucune clé et n'appelle aucune IA. L'âge
  minimum de l'assistant est demandé avant l'installation de l'extension (case déjà présente) ; la conformité de
  l'assistant relève de son fournisseur.
- « Résumés en cache marqués IA » : sans objet tant que Grio ne produit pas de résumés lui-même.

## Plus tard

LLM local d'environ 0,5 milliard de paramètres, facultatif, pour reformuler seulement ; cache sémantique des réponses.
