# ADR 0016 — Capturer depuis n'importe où (ordinateur)

- Statut : accepté — 20 déc. 2026 (J19)
- Backlog : P3 (partie ordinateur)

## Contexte

L'élève doit noter une idée ou une tâche en 2 s sans quitter ce qu'il fait. Cela demande trois choses
nouvelles pour Grio : un raccourci global du système, une deuxième fenêtre, et éventuellement une présence
en arrière-plan.

## Décision

1. **Raccourci global** : plugin officiel `tauri-plugin-global-shortcut`, enregistré **côté Rust**
   (commande étroite `definir_raccourci_capture`, raccourci revalidé). Le front n'a aucune permission du plugin.
   Défaut `Alt+Maj+Espace` (Windows, Linux) et `⌃⇧Espace` (macOS) : on évite `Ctrl+Alt`, qui vaut AltGr
   sur les claviers AZERTY et BÉPO et se déclencherait en pleine frappe. Modifiable, désactivable ;
   si le système le refuse, message calme.
2. **Fenêtre « capture »** créée **cachée au lancement** (ouverture instantanée), sans bordure, au premier plan,
   centrée sur l'écran de la souris. Une ligne + une bascule visible **Idée / Tâche** (Tab), proposée
   automatiquement par l'analyseur de saisie : tâche seulement si une date est comprise.
3. **Aucun accès aux données** pour cette fenêtre : capability `capture` limitée à `capture_soumettre`
   et `cacher_capture`. Elle ne charge pas le magasin et ne lit pas le presse-papiers.
4. **Accusé de réception** : `capture_soumettre` valide (une ligne, 2 000 caractères) puis écrit la ligne dans
   `captures-en-attente.jsonl` (avec `fsync`) **avant** que la fenêtre se cache. La fenêtre principale lit et
   vide la file au lancement et à chaque capture (`captures_en_attente`), revalide chaque entrée, puis crée
   la tâche ou ajoute l'idée à **une note « Idées du jour »** dans « À ranger » (une note par jour, pas une par idée).
5. **Arrière-plan désactivé par défaut.** Après une première capture, à la première fermeture, une seule question
   « Garder Grio prêt pour capturer ? » ; réponse mémorisée et modifiable dans Réglages. Si oui : icône dans
   la zone de notification (Capturer, Ouvrir Grio, Quitter Grio) et fermer = cacher.
6. **Linux Wayland**, où les raccourcis globaux sont bloqués : plugin `single-instance` et argument
   `grio --capture`, à associer à un raccourci du système.
7. Mobile : rien dans ce jalon (plugins réservés à l'ordinateur par `cfg`).

## Conséquences

- Deux plugins de plus (ordinateur seulement), la fonctionnalité `tray-icon` de Tauri.
- La file de capture est hors du coffre synchronisé : elle ne vit que le temps d'être lue.
- Plus tard : partage Android « Envoyer vers Grio », raccourci d'icône, lancement au démarrage (opt-in),
  capture du texte sélectionné, rappel hebdomadaire de tri de « À ranger ».
