# Guide de test — version de test (J17)

Ce qu'aucun test automatique ne peut vérifier, à faire à la main. Une case par point ; noter l'appareil.

## Installer
- **Windows** : `apps/grio/src-tauri/target/release/bundle/nsis/Grio_0.1.0_x64-setup.exe`. Windows SmartScreen prévient (installateur non signé) : « Informations complémentaires › Exécuter quand même ».
- **Android** : `apps/grio/src-tauri/gen/android/app/build/outputs/apk/universal/release/app-universal-release.apk` (autoriser l'installation depuis la source).

## 1. Premier lancement (5 min)
- [ ] Premiers pas : ajouter 2 cours, choisir une ambiance. Le thème est appliqué avant l'affichage (pas de flash blanc en sombre).
- [ ] Ctrl N ouvre une note dans le cours en cours ; la note est retrouvée après fermeture de l'app.

## 2. Emploi du temps par lien (ADR 0013)
- [ ] Planning › Importer › coller le lien iCal de l'ENT (Pronote, ADE, Google…). Aperçu, rangement, « S'abonner ».
- [ ] Le lien n'apparaît jamais en entier (seulement « site ••• »).
- [ ] Couper le Wi-Fi, « Actualiser » : « Dernière version gardée · … », rien n'est effacé.
- [ ] Rattacher une note à un cours importé, « Actualiser » : la note reste rattachée.
- [ ] « Oublier ce lien » : les cours restent, la ligne disparaît.

## 3. Écrire à la main (ADR 0011)
- [ ] Stylet : écrire, gommer (bouton du stylet), lasso, annuler. Le doigt fait défiler.
- [ ] Latence ressentie acceptable ? (noter l'appareil et le stylet)

## 4. Assistant de bureau (ADR 0014, ordinateur)
- [ ] Réglages › Assistant IA › Activer, cocher l'âge, « Installer dans Claude Desktop ».
- [ ] Claude Desktop demande la confirmation ; « Quels sont mes cours dans Grio ? » ; Grio affiche « Branché ».
- [ ] Mode examen 1 h : Claude ne lit plus rien ; le journal montre « refusé ».

## 5. Transfert (ADR 0009)
- [ ] Archive avec mot de passe, case « lien d'emploi du temps » cochée, import sur le téléphone : le Planning se met à jour tout seul sur le téléphone.
- [ ] Même identité (trame, encre, police) ; thème propre à chaque appareil.

## 6. Pistes de J51 (ADR 0048)
- [ ] Planning › « Mois » : le mois entier, aujourd'hui marqué ; toucher un jour ouvre sa semaine.
- [ ] Glisser un PDF, un Word, un CSV ou une image sur une note ouverte : ils s'y ajoutent. Ailleurs : une note par fichier.
- [ ] Carte d'un PDF › « Annoter » : écrire et surligner au stylet sur les pages ; « Terminer » ; la carte dit « annoté sur N pages ».
- [ ] Dessin manuscrit › « En texte » : le texte reconnu apparaît sous le dessin (écrire lisiblement, en lettres détachées).
- [ ] Barre latérale : glisser une activité sur une autre la range dessous ; la page de l'activité regroupe les objectifs.
- [ ] Dessin : une flèche tracée d'un geste, maintenue 400 ms à la fin, devient une flèche nette.

## Remonter un problème
Ce qui a été fait, ce qui était attendu, ce qui s'est passé, l'appareil. Jamais de capture contenant le lien d'emploi du temps.
