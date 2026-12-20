# ADR 0009 : archive « .grio » et fusion entre appareils (avant la synchronisation)

- Statut : accepté (J11, 20 déc. 2026)
- Décideurs : équipe Grio, avec l'avis du panel d'experts. La première version (« la plus récente gagne ») a été refusée : elle aurait perdu des données sans prévenir.

## Contexte
Grio tourne sur PC et sur téléphone. La synchronisation chiffrée par relais (CRDT) est prévue en V2. En attendant, l'élève doit pouvoir passer ses notes et révisions d'un appareil à l'autre :
- sans serveur ;
- sans perdre de données ;
- même si les horloges des deux appareils sont décalées.

## Décision
1. **Versions par horloge logique hybride (HLC)** :
   - chaque appareil a un identifiant ;
   - chaque création ou modification reçoit `hlc` (une version comparable entre appareils, même si leurs horloges diffèrent) ;
   - chaque objet garde `sync`, la dernière version que les deux appareils ont eue ;
   - l'horodatage est automatique : il est fait dans le réducteur, en comparant l'état avant et après chaque action.
   - Les versions des notes sont écrites dans leur en-tête YAML (`version`, `commune`).
2. **Fusion** (`@grio/core/fusion.ts`, pure et testée) :
   - même version → rien à faire ;
   - un seul côté a changé depuis la version commune → sa version passe ;
   - **les deux ont changé → les deux versions sont gardées**. La plus récente garde l'id ; l'autre devient « … (autre version) », avec un id déterministe pour que le résultat soit le même quel que soit l'appareil qui fusionne ;
   - **suppression contre modification → la modification gagne**. Une pierre tombale n'efface que la version que l'appareil qui a supprimé connaissait. Les pierres tombales voyagent dans l'archive et sont gardées 90 jours ;
   - **journal de révision et alias : union**. L'état FSRS est recalculé à partir du journal, jamais choisi par « le plus récent gagne ».
   - Propriétés testées : rejouer un import ne change rien ; l'ordre des imports ne change pas le contenu.
3. **Archive `.grio`** :
   - un fichier JSON, sans zip donc sans chemin à extraire ;
   - versionné (`format`, `version`) ;
   - **chiffré par défaut** : Argon2id (t=2, m=19 Mio) puis XChaCha20-Poly1305 (`@noble/hashes`, `@noble/ciphers`, bibliothèques auditées, licence MIT). Désactiver le chiffrement affiche un avertissement explicite ;
   - ne contient jamais les réglages de l'appareil, l'accès IA, le thème ni l'identité de l'appareil.
4. **Import sûr** :
   - taille plafonnée (200 Mo) ;
   - schéma et ids validés (ceux des notes suivent `[A-Za-z0-9-]{1,64}`) ;
   - une seule anomalie refuse toute l'archive ;
   - **sauvegarde du coffre** avant la fusion (`sauvegardes/`, les 5 dernières) ;
   - remplacement en une seule opération, résumé affiché, « Annuler l'import ».
5. **Fichiers** : extensions Tauri `dialog` et `fs`, limitées au fichier que l'élève choisit dans la boîte de dialogue du système. Pas d'accès général au disque.
6. **Android** :
   - `applicationId` = `app.grio`, définitif ;
   - **sauvegarde Android désactivée** (`allowBackup=false` et `data-extraction-rules`) : le coffre ne part pas sur le cloud de Google à l'insu de l'élève ;
   - la clé de signature est **hors du dépôt** (`~/.grio/signature/`, avec un LISEZ-MOI qui demande d'en garder une copie de secours) ;
   - enregistrement immédiat quand l'app passe en arrière-plan ;
   - le bouton Retour revient dans Grio.

## Conséquences
- \+ Aucune perte silencieuse : au pire, deux versions côte à côte.
- \+ Le format, les versions et les pierres tombales préparent la synchronisation V2. Les HLC restent utiles avec un CRDT.
- − Le transfert est manuel : il faut exporter, transmettre, importer. Le Wi-Fi local, puis le relais V2, le remplaceront.
- − Les copies « (autre version) » sont à trier à la main.
