# Assistant IA (J10)

Grio ne contient pas d'IA et n'en appelle aucune. Il **ouvre une porte en lecture seule** à l'assistant que l'élève choisit (Claude Desktop, par exemple), par le protocole MCP. Cette porte est **fermée par défaut**.

## Activer
Réglages › Assistant IA › « Connecter un assistant… ». Un écran dit, en clair :
- ce que ça permet (lire, jamais modifier) ;
- **ce qui sort de l'ordinateur** : ce que l'assistant lit part chez son fournisseur ;
- ce qui n'est jamais transmis : les notes « Privée » et les cours non partagés ;
- l'âge minimum fixé par chaque assistant (Claude.ai : 18 ans) ;
- la prudence à avoir avec un assistant qui a aussi accès au web.

Puis « Activer en lecture seule ».

## Régler
- **Cours partagés** : Tous, ou une liste. Les notes « À ranger » ne sont partagées qu'avec « Tous ».
- **Note privée** : bouton cadenas en haut de chaque note. La note n'est jamais transmise, même par un lien.
- **Mode examen** : couper 1 h, 3 h ou jusqu'à ce soir. C'est présenté honnêtement comme un engagement envers soi-même.
- **Brancher Claude Desktop** : 3 étapes et la configuration à copier, avec les vrais chemins.
- **Ce que l'assistant a lu** : « Aujourd'hui : 4 lectures », les dernières entrées (« 10:42 a cherché dans tes notes « TCP » · 3 éléments »), et « Effacer le journal ». Le journal est conservé 30 jours.

## Ce que l'assistant peut faire
| Outil | Rôle |
| --- | --- |
| `lister_cours` | cours partagés, nombre de notes et de tâches ouvertes |
| `chercher_notes` | recherche (accents ignorés), extraits, 20 résultats au plus |
| `lire_note` | Markdown, liens sortants, notes qui la citent |
| `lister_taches` | arbre des étapes, avancement, « en attente de », temps planifié |
| `emploi_du_temps` | créneaux et temps libre (14 jours au plus, selon ta journée de travail) |
| `revisions_du_jour` | questions dues, **sans les réponses** |
| `reveler_reponse` | la réponse, après ta tentative |

**Prompts fournis** : « Prépare ma semaine », « Interroge-moi », « Qu'ai-je à rendre ? ». Ils demandent de proposer sans rien modifier, et d'interroger avant de révéler.

Sécurité et choix techniques : [ADR 0008](../03-architecture/adr/0008-assistant-ia-mcp-lecture.md).

**Reportés** :
- installation en un clic (`.mcpb`), puis binaire sans Node ;
- guide pour d'autres assistants, dont des modèles locaux (piste pour les mineurs) ;
- écritures proposées et validées (V2) ;
- accès sur mobile.
