# ADR 0042 — Compagnon (ordinateur), tuile de capture (Android) et saisie vocale (J45)

## Contexte
L'élève quitte Grio quand il travaille ailleurs : un PDF, un site, un logiciel. Il revient pour savoir quoi faire,
regarder le temps restant ou noter une idée, puis se perd. L'utilisateur a demandé « le widget » et une saisie vocale.
Avis du panel (dev, IA, marketing, juriste, élèves, pédagogie, sécurité, UI/UX, prof, parent) :
- sur ordinateur, une pastille flottante plutôt qu'un widget de bureau natif, que l'on ne peut pas tenir depuis Windows ;
- sur Android, le widget d'écran d'accueil viendra plus tard ; au J45, une action rapide de capture ;
- la voix ne fait que transcrire, et le texte est relu avant d'être enregistré ;
- aucun son n'est envoyé en ligne sans accord explicite : c'est une donnée de mineur qui partirait hors de l'UE ;
- l'écoute est visible et audible, et s'arrête seule ;
- aucune notification, presque aucun calcul au repos.

## Décision
1. **Compagnon** (fenêtre Tauri `compagnon`, ordinateur seulement) :
   - Contenu : prochain pas, minuteur de focus avec sa jauge, nombre d'idées mises de côté et de tâches de la semaine, et une ligne de capture (Tab pour choisir Idée ou Tâche, avec micro).
   - Repli : il se réduit en **pastille tissée**, la trame de l'élève, entourée d'un anneau qui se remplit avec le focus et montre les minutes restantes. On glisse pour la déplacer, on la touche pour la déplier.
   - Placement : toujours au-dessus des autres fenêtres, sans bordure, hors de la barre des tâches. Sa position est mémorisée et ramenée sur un écran branché.
   - Isolation : il **ne lit pas le coffre**. La fenêtre principale lui envoie une `VueCompagnon` réduite, revalidée à la réception (`vueCompagnonValide`). Il renvoie seulement quatre actions fermées (`demander`, `focus_demarrer`, `focus_terminer`, `ouvrir`), filtrées une première fois par la commande Rust puis par `actionCompagnonValide`.
   - Droits : écouter, se déplacer, déposer une capture (commande de J19), se replier, envoyer une action. Pas d'accès au réseau, pas de commande générique.
   - Coût : une mise à jour par seconde seulement quand un minuteur tourne, sinon aucune.
2. **Tuile Android « Capturer »** (TileService) : elle ouvre la saisie rapide en passant par l'action `app.grio.CAPTURER`, reçue par PartagePlugin. Elle ne lit rien et n'envoie rien.
3. **Saisie vocale** (bouton micro dans la note, la saisie rapide, le focus, la capture et le compagnon) :
   - **Choix du moteur** (`choisirMoteur`, logique pure) :
     - sur le téléphone, la reconnaissance **sur l'appareil** (Android 12+, `createOnDeviceSpeechRecognizer`, hors ligne) ;
     - sinon le **service en ligne** du navigateur, seulement après accord, avec un écran qui dit où part la voix ; l'accord se retire dans Réglages › Voix et compagnon ;
     - sinon la **dictée du système** : Grio montre le geste (Windows + H, Fn Fn, micro du clavier) et n'envoie rien.
   - **Texte** : il arrive en brouillon, au curseur, et n'est jamais enregistré tout seul. `nettoyerDictee` gère :
     - la ponctuation dite (« virgule », « point à la ligne »…) ;
     - les espaces à la française et les majuscules ;
     - le retrait des caractères de contrôle et d'inversion bidi ;
     - la limite de 2 000 caractères.
   - **Écoute** : on la voit (anneau, bulle « J'écoute · sur l'appareil / en ligne », texte provisoire), on l'entend (bip synthétisé, sans fichier) et un lecteur d'écran l'annonce (`role=status`). Elle s'arrête après 8 s de silence, au plus tard après 2 minutes, et jamais elle ne continue en arrière-plan (onPause sur Android).
   - **Micro** : sur Android, il est demandé au premier usage. Aucun son n'est gardé.
   - **Démo** : le service en ligne y est coupé, et le compagnon n'y reçoit rien.

## Conséquences
- Mesures E2E (Edge, mock Tauri) :
  - Compagnon : vue invalide ignorée ; prochain pas affiché ; Focus, minuteur (23:54) et Arrêter fonctionnent ; capture d'une idée en un geste ; repli en pastille (« 24 min restantes ») puis dépli au toucher.
  - Fenêtre principale : action inconnue ignorée ; `focus_demarrer` et `focus_terminer` appliqués ; la vue envoyée ne contient que ce qui est montré.
  - Voix : sans accord, l'aide « Windows + H » s'affiche et rien ne part. Après accord, le texte provisoire s'affiche, puis « Rendre le dm de physique, vendredi » est inséré et compris comme tâche pour vendredi. Une erreur réseau donne un message clair. L'accord se retire dans Réglages.
  - Démo : toujours **0 écriture**.
- L'analyse de saisie retire la ponctuation restée en bout de titre après une dictée.
- Limite : la dictée Windows (Windows + H) passe par le service de Microsoft, mais c'est un réglage du système, pas un envoi de Grio. Le plugin Android (Kotlin) est vérifié à la relecture ; il n'est pas encore compilé par la CI.
- Plus tard :
  - widget Android d'écran d'accueil (Glance), puis WidgetKit sur iOS dès qu'un Mac est disponible ;
  - reconnaissance locale sur ordinateur (modèle Whisper) quand un chargement sûr existera ;
  - commandes vocales simples, après des essais en usage réel.
