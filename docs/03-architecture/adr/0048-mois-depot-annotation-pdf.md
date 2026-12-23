# ADR 0048 — Vue Mois, glisser-déposer, ménage des documents, écriture convertie, PDF annoté (J51)

## Contexte
Après la clôture de J50, l'élève a demandé de reprendre les pistes restées ouvertes dans les ADR 0043 à 0047, **sauf les notifications de début de créneau** (écartées : risque de surcharge, décision de l'élève).

## Décision
- **Planning, vue Mois** : une bascule « Semaine | Mois » dans l'en-tête.
  - Le mois est une vue d'ensemble en lecture seule : 3 créneaux par jour au plus, puis « +N autres ».
  - Toucher un jour ouvre sa semaine, où l'on agit.
  - Les filtres (vues, cours, agendas) s'appliquent aussi. Le mois d'une semaine est celui de son jeudi.
- **Glisser-déposer des fichiers sur la fenêtre** :
  - `dragDropEnabled: false` dans `tauri.conf.json` : la page reçoit enfin les fichiers, alors que Tauri les interceptait. Cela répare aussi le dépôt d'image sur la Planche.
  - Sur une note ouverte : image → photo, PDF/Word → carte jointe, Markdown/texte/CSV → contenu inséré.
  - Ailleurs : une note par fichier, rangée dans « À ranger ».
  - Un voile indique ce qui va se passer ; tout autre fichier est ignoré, avec un message.
- **Ménage des documents** : même règle que pour les photos.
  - Au démarrage, un document qu'aucune note n'utilise va dans `documents/corbeille`, vidée après 30 jours.
  - Il en revient s'il est de nouveau utilisé, et reste lisible entre-temps.
  - Seuls les fichiers `<id>.<pdf|docx|md|txt>` sont touchés.
- **Activité regroupée** : la page d'une activité montre les objectifs de la semaine de ses sous-activités (jauge, « 2 sur 3 atteints »).
  - Dans la barre latérale, glisser une activité sur une autre la range dessous, sur un seul niveau.
  - La lâcher dans la liste la remet au premier niveau. Le menu « Ranger sous » reste, pour le tactile.
- **Flèches** : un geste « hampe puis deux barbes » (aller-retour depuis la pointe, ou d'une barbe à l'autre) devient une flèche redressée, barbes égales à ±30°.
- **CSV → tableau** : séparateur deviné (`;`, `,`, tabulation), guillemets RFC 4180, UTF-8 ou Windows-1252 (Excel français). Bornes : 500 lignes et 30 colonnes.
- **« En texte »** (écriture manuscrite) :
  - l'encre (ou la sélection du lasso) est rendue en PNG noir sur blanc, puis reconnue sur l'appareil ;
  - moteurs : Windows.Media.Ocr (commande `reconnaitre_image`, PNG vérifié, 12 Mo au plus, fichier temporaire effacé aussitôt) et ML Kit sur Android ;
  - le texte s'ajoute sous le dessin, à relire ; le dessin reste.
- **PDF annoté au stylet** : pdf.js (Mozilla, Apache-2.0), chargé à la demande.
  - Il dessine les pages sur l'appareil, sans réseau ni `eval`. Son travailleur est empaqueté par Vite : même origine, la CSP ne change pas.
  - Une couche d'encre par page, au format des dessins (`BlocEncre`), est gardée dans le bloc `grio-document` (`annotations`). Le PDF d'origine n'est jamais modifié.
  - Doigt = défiler ; stylet ou souris = écrire. Outils : stylo, surligneur, gomme, 7 encres.
  - La page reste claire en thème sombre.
- **Linux** : WebKitGTK n'a pas de visionneuse PDF. Le PDF s'y lit dans l'annoteur : « Lire et annoter » remplace « Ouvrir à côté ».

## Sécurité
- Deux commandes ajoutées, chacune bornée :
  - `ranger_documents` (identifiants validés, liste fermée d'extensions) ;
  - `reconnaitre_image` (signature PNG, taille plafonnée, aucun chemin venant de l'interface).
- pdf.js est installé sans son module natif facultatif (`@napi-rs/canvas`, qui ne sert qu'à Node) ; rien de natif ne s'exécute.
- Annotations : chaque page est relue par le décodeur d'encre et ses plafonds ; 4 Mo au plus par document.

## Conséquences
- Les annotations restent dans Grio : un export du PDF annoté (pages + encre) est à faire si les élèves le demandent.
- Sur macOS et Linux, « En texte » n'a pas encore de moteur : Grio le dit, sans erreur.
- La reconnaissance de Windows est faite pour l'imprimé : une écriture soignée passe, une écriture rapide moins bien. Le résultat est toujours présenté « à relire ».
