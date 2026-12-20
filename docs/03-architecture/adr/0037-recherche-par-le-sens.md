# ADR 0037 — Recherche par le sens : Model2Vec int8, Rust pur, sur l'appareil

- Statut : accepté — 20 déc. 2026 (J40). Précise l'ADR 0036, point 9.

## Contexte

L'ADR 0036 prévoyait multilingual-e5-small (int8, ONNX). Avant de coder, je l'ai mesuré sur ce PC (Ryzen 5 5625U, sans GPU) :

| Essai | Résultat |
|---|---|
| e5-small int8 avec tract (Rust pur) | 0,56 s par requête courte, 19 s pour un passage de 512 tokens : le calcul int8 de tract est lent. Refusé. |
| e5-small avec onnxruntime en statique | ne se lie pas avec la chaîne MSVC disponible. |
| onnxruntime en dynamique (DLL téléchargée) | exécuter une bibliothèque téléchargée a été bloqué, à juste titre. Écarté. |
| **Model2Vec potion-multilingual-128M** (MIT) | **0,2 ms par texte**, Rust pur, aucune DLL. |

Jeu d'évaluation de 30 recherches en français reformulées (sans les mots de la note) : e5-small 19/30 en premier et 27/30
dans les 3 premiers ; Model2Vec 17/30 et 24/30, identique en int8. Avec la fusion mots + sens, l'écart pèse peu, et
Model2Vec est environ 2 500 fois plus rapide.

## Décision

1. **Modèle** : potion-multilingual-128M (Minish Lab, licence MIT), révision figée `73908c34`. Un vecteur par token
   (500 353 × 256), moyenne, normalisation L2.
2. **Téléchargement à la demande**, depuis Réglages ou une ligne discrète sous une recherche pauvre (une seule fois,
   refusable pour de bon ; jamais en fenêtre). Côté Rust uniquement, HTTPS, tailles et **empreintes SHA-256 figées dans le
   code**. Les poids (512 Mo en f32) sont **quantifiés en int8 au fil du téléchargement** (une échelle par ligne) :
   128 Mo sur le disque, jamais le fichier complet. Écriture atomique : rien n'est installé si une empreinte ne correspond pas.
   Sur téléphone, le bouton demande de confirmer le Wi-Fi (le système n'expose pas le type de réseau de façon fiable).
3. **Mémoire** : modèle chargé au premier usage (128 Mo de poids plus le tokenizer), libéré après 2 min sans usage.
4. **Rien sur le disque côté notes** : les vecteurs sont calculés à la volée et gardés en mémoire (0,2 ms par passage :
   1 000 notes s'indexent en environ 2 s). Rien à chiffrer ni à effacer, rien ne sort de l'appareil, notes privées comprises.
5. **Fusion** : mots (index existant) puis sens, par RRF. Plancher de similarité 0,22 (calibré : 95 % des paires sans
   rapport sont en dessous) et **au plus 5 notes trouvées seulement par le sens**, chacune avec son passage et la mention
   discrète « Proche par le sens ». Pas d'icône, pas de badge « IA ».
6. **Commandes dédiées** (`sens_etat`, `sens_installer`, `sens_annuler`, `sens_supprimer`, `sens_vecteurs` bornée à
   512 textes de 4 000 caractères), autorisées une par une dans les capacités.
7. **Licence et provenance** affichées dans Réglages et À propos.

## Plus tard

Héberger le fichier int8 (150 Mo) avec les versions de Grio quand le dépôt distant existera, pour éviter de télécharger
512 Mo ; liens suggérés, doublons de cartes, rangement des captures ; modèle plus petit pour les téléphones modestes ;
recherche par le sens pour l'assistant via MCP.
