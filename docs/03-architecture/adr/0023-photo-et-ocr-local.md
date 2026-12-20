# ADR 0023 — Photo du tableau et lecture du texte sur l'appareil

- Statut : accepté — 20 déc. 2026 (J26)
- Backlog : C5

## Contexte

L'élève veut garder le tableau et en tirer du texte cherchable, sans envoyer de photo de cours (ni de personnes) en ligne.

## Décision

1. **Entrée** : bouton « Photo » de la note (appareil photo sur Android, fichier sur ordinateur) et coller une image.
2. **Préparation dans la vue web** : décodage par le décodeur du navigateur (processus isolé et durci), contrôle
   25 Mo / 40 mégapixels / JPEG-PNG-WebP-HEIC, redimensionnement à 2000 px, **ré-encodage JPEG** : aucune métadonnée
   d'origine (EXIF, position GPS). Écart assumé avec l'avis du panel (« décoder dans Rust avec la crate `image` ») :
   ce décodeur est déjà présent, isolé et mis à jour avec le système ; Rust n'accepte ensuite **que** ce JPEG neuf
   (signature, 8 Mo, 4096 px de côté lus dans l'en-tête SOF), ce qui ferme la porte aux « bombes » d'image.
3. **Stockage** : `pieces/<uuid>.jpg` dans le coffre, écriture atomique, commandes étroites par identifiant
   (`enregistrer_piece` en corps binaire, `lire_piece`, `ranger_pieces`, `reconnaitre_texte`). Image Markdown standard
   `![Photo du tableau, 20 déc.](pieces/<id>.jpg)` (texte alternatif automatique), affichée par URL `blob:` (CSP `img-src blob:`).
   Pièces orphelines : corbeille, supprimées après 30 jours ; une pièce de nouveau utilisée en revient.
4. **Lecture du texte, toujours sur l'appareil** :
   - Windows : `Windows.Media.Ocr` (intégré, langues du profil), fil séparé, 15 s au plus ;
   - Android : ML Kit, modèle latin **embarqué** (plugin intégré `ocr`, une commande ; +13 Mo dans l'APK, le prix du hors-ligne) ;
   - macOS (Vision) et Linux (Tesseract) : plus tard ; la photo est gardée et on le dit.
   Automatique par défaut (réglage « Lire le texte des photos automatiquement »), sous la photo dans un bloc
   « Texte reconnu — à vérifier ». Insérer la photo et insérer le texte sont deux gestes annulables séparément.
5. **Export** : la photo part dans `images/` du zip Markdown (lien réécrit) et dans le PDF (impression attendue
   jusqu'au chargement des photos).
6. **IA** : le texte reconnu fait partie de la note (règles habituelles, notes privées exclues) ; les photos ne sont
   jamais lues par l'assistant.

## Conséquences

- Les pièces ne voyagent pas encore dans l'archive de transfert (prochaine étape : option « avec photos », avertissement au-delà de 200 Mo).
- Plus tard : recadrage et redressement 4 coins, plusieurs photos à la suite, recherche dans le texte des images, formules.
