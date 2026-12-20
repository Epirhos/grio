# ADR 0013 — Abonnement à un emploi du temps par lien iCal

- Statut : accepté (20 déc. 2026)
- Contexte : J15. Beaucoup d'élèves n'ont pas de fichier .ics, mais Pronote, ADE, Hyperplanning, Google et Outlook donnent un « lien secret iCal ». Conception jugée par le panel d'experts (devs, IA, marketing, juriste, étudiant, lycéen, pédagogie, sécurité, UI/UX, prof, parent).

## Décision
1. **Commande native étroite** `recuperer_ics(url)` (Rust, `ureq` + rustls, sans cookies, sans compression, sans mandataire). Pas de plugin HTTP générique, et le front ne peut rien appeler d'autre.
   - Liens https seulement ; `webcal://` est converti en https ; aucun identifiant dans l'URL ; 2 048 caractères au maximum.
   - Anti-SSRF :
     - un résolveur dédié refuse l'hôte si une seule de ses adresses est locale ou privée : boucle locale, 0/8, 10/8, 172.16/12, 192.168/16, 169.254/16, 100.64/10, multidiffusion, ::1, fc00::/7, fe80::/10, IPv4 cachées dans IPv6 ;
     - la connexion se fait sur l'adresse vérifiée, ce qui empêche le DNS rebinding ;
     - les redirections (3 au maximum) sont suivies une par une, et chacune est revérifiée.
   - Délai de 15 s, 5 Mo au maximum. La réponse doit commencer par `BEGIN:VCALENDAR`.
2. **Identifiants stables** : chaque créneau prend l'identifiant `ics-<empreinte(source | UID | début d'origine)>`.
   - Une séance déplacée (RECURRENCE-ID) garde son identifiant, donc les notes et tâches qui lui sont rattachées restent liées.
   - S'applique aussi à l'import de fichier.
3. **Jamais d'effacement silencieux** :
   - un calendrier reçu vide est refusé ;
   - si plus de la moitié des cours disparaît, Grio demande « Garder l'ancien / Mettre à jour ».
4. **L'aperçu ne s'affiche qu'au premier abonnement.** Ensuite, Grio actualise seul au lancement puis toutes les 6 h, et annonce sobrement « 2 cours déplacés ».
5. **Le lien est un secret.**
   - L'interface n'affiche que le site (« edt.univ.fr ••• »), et aucun message d'erreur ne le contient.
   - Le serveur MCP le retire avant toute lecture : l'IA ne le voit jamais.
   - « Oublier ce lien » l'efface ; les cours déjà importés restent.
   - Il est transféré **seulement dans une archive chiffrée**. Une case cochée par défaut l'annonce et permet de le décocher.
6. **État propre à l'appareil**, non synchronisé (dernière réussite, échec en cours) : « Actualisé il y a 2 h », « Dernière version gardée · pas de connexion », « vérifie le lien » après 7 jours d'échecs. Jamais de rouge.
7. **Navigateur (développement)** : l'abonnement n'est pas disponible (CORS), et un message clair le dit.

## Plus tard
- Plusieurs abonnements avec leurs couleurs.
- ETag / If-Modified-Since.
- Notification facultative quand un cours change de salle.
