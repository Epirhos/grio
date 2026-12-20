# ADR 0041 — Guide des fonctionnalités, aide « ? » et démo en bac à sable (J44)

## Contexte
Grio a beaucoup de fonctionnalités (notes, stylet, planning, révision, activités, planche, IA locale…).
L'élève doit pouvoir les découvrir, comprendre comment s'en servir et les essayer sans risquer ses données.
Avis du panel (dev, IA, marketing, juriste, élèves, pédagogie, sécurité, UI/UX, prof, parent) :
démo isolée avec IA et réseau coupés, bandeau permanent « rien n'est enregistré », sortie en un geste ;
« Essayer » n'ouvre jamais les vraies données ; visite adaptée au téléphone, au stylet et au mouvement réduit ;
fiches versionnées avec l'app ; pas de vidéo ; et un test qui prouve zéro écriture.

## Décision
1. **Catalogue pur** dans `packages/core/src/guide.ts` : 20 fiches réparties en 9 moments (résumé, 3 étapes,
   « pourquoi ça marche » avec sa source quand il y en a une, raccourci, vue d'essai), plus les raccourcis et les gestes.
   La recherche ignore les accents et la casse, et classe d'abord les titres. `VERSION_GUIDE` est vérifiée par un test
   contre la version de l'app : le guide ne peut pas décrire une autre version.
2. **Guide** plein écran (F1, Ctrl /, Réglages) et **aide « ? »** discrète sur chaque écran : elle ouvre les fiches
   de la rubrique courante (`fichesDeVue`). Le guide ne garde aucune trace de ce qui est lu.
3. **Démo en bac à sable** (`demo/bacasable.ts`, `demo/Racine.tsx`). La racine monte soit l'app réelle, soit la démo,
   jamais les deux. En entrant, on enregistre l'état réel, puis on démonte son magasin. Défense en profondeur :
   - magasin d'exemple **sans persistance** (`FournisseurEtat bacASable`), sans lecture ni écriture du coffre ;
   - `dansApp()` répond « non » : chaque module prend son repli en mémoire ;
   - **pare-feu IPC** : seuls les événements et trois commandes de lecture passent, toute autre commande est refusée ;
   - **réseau coupé** : `fetch` refuse les autres origines (IA, agendas, sites) ;
   - exports et fichiers refusés, avec une annonce ;
   - stockage local photographié à l'entrée et restauré à la sortie.
   En sortant, le magasin réel est remonté et relit le coffre.
4. **Visite guidée** de 8 étapes sur de vrais écrans de la démo : projecteur, bulle, flèches et Échap, feuille du bas
   sur téléphone, aucune transition si `prefers-reduced-motion`. Elle est proposée au premier lancement
   (« Visite guidée d'abord ») puis toujours disponible dans le guide. Elle remplace l'ancienne démo, qui écrasait l'état.

## Conséquences
- Mesure E2E (Edge, mock Tauri) : visite complète en 8 étapes, création de note et export tentés en démo,
  **0 commande d'écriture** émise, fetch externe et `invoke("enregistrer_etat")` refusés, stockage local identique
  et notes réelles intactes après la sortie, sans trace de la démo, pare-feu IPC levé.
- Un nouveau module qui écrit doit passer par `dansApp()`, `invoke` ou `enregistrerExport` : il hérite ainsi de l'isolation.
  Le test E2E t44 détecte toute écriture nouvelle.
- Plus tard : petites illustrations SVG par fiche, fiches liées depuis les états vides.
