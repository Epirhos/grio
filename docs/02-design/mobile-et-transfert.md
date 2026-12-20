# Mobile et transfert entre appareils (J11)

## Grio sur Android
- **APK signé**, arm64, environ 7 Mo, installé à la main : pas de Play Store en phase 0. Une tablette affiche l'interface Large, un téléphone l'interface Compact.
- **Bouton ou geste Retour** : il ferme d'abord un panneau ouvert, puis revient à l'écran précédent dans Grio.
- **Enregistrement immédiat** dès que l'app passe en arrière-plan : Android peut la fermer sans prévenir.
- **Écran** : zones sûres respectées (encoche, barre de gestes), cibles tactiles d'au moins 40 px (48 px pour les onglets).
- **Assistant IA masqué** : pas de serveur MCP sur téléphone.
- **Sauvegarde Android désactivée** : le coffre ne part pas sur le cloud de Google à ton insu.
- iOS demande un Mac : ce sera via une intégration continue macOS.

### Installer sur ton téléphone
1. Copie `app-universal-release.apk` sur le téléphone, par câble ou en l'envoyant à toi-même.
2. Ouvre-le et autorise l'installation depuis cette source.
3. Garde une copie du dossier `~/.grio/signature` : sans lui, une mise à jour obligerait à désinstaller Grio, et donc à perdre ses données sur le téléphone.

## Transférer entre PC et téléphone
Réglages › **Transférer entre appareils**
1. Sur l'appareil de départ : « Créer une archive… ». Choisis un mot de passe : il est demandé par défaut, et y renoncer affiche un avertissement.
2. Fais passer le fichier `.grio` comme tu veux : câble, cloud perso, message à toi-même.
3. Sur l'autre appareil : « Importer une archive… », puis le mot de passe.
4. Grio **sauvegarde le coffre**, **fusionne**, puis affiche un résumé : ajoutés, mis à jour, supprimés, révisions, conflits. « Annuler l'import » remet tout comme avant.

### Ce que la fusion garantit
- **Rien n'est écrasé sans prévenir.** Si une note a été modifiée sur les deux appareils, les deux versions sont gardées : l'une s'appelle « … (autre version) ».
- **Modifier l'emporte sur supprimer** : une note supprimée sur le PC mais modifiée ensuite sur le téléphone est gardée.
- **Révisions** : celles des deux appareils s'additionnent, et le calendrier de révision est recalculé à partir de l'ensemble.
- Importer deux fois la même archive ne change rien.
- **Jamais transférés** : les réglages de l'appareil, l'accès de l'assistant IA, le thème.

Conception jugée par le panel d'experts. La première version (« la plus récente gagne ») a été refusée, et les 9 changements obligatoires sont appliqués. Détails : [ADR 0009](../03-architecture/adr/0009-format-grio-et-fusion.md).

**Reportés** :
- synchronisation directe en Wi-Fi local, puis relais chiffré (V2) ;
- iOS via CI macOS ;
- Play Store (fiche « Data safety », mineurs) ;
- rejet de la paume au stylet ;
- feuille de partage Android.
