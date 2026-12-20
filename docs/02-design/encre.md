# Écrire à la main (J13)

Rôle : designer produit senior (`direction-v2.md`). Conception jugée par le panel d'experts, avec les experts sécurité et UI/UX. Leurs changements obligatoires sont appliqués.

## Ce que fait l'élève
- **Créer un dessin :** dans une note, « Écrire à la main ». Un bloc s'ouvre sous le paragraphe. Le papier par défaut est le dernier utilisé : ligné, quadrillé, pointillé, Seyès ou blanc.
- **Écrire :** au stylet, avec la pression ; à la souris ; ou au doigt, s'il n'y a pas de stylet. Le bloc s'agrandit tout seul quand on écrit près du bas.
- **Palette :** stylo, surligneur (sous l'encre), gomme et lasso ; 7 couleurs issues des tokens ; 3 épaisseurs ; annuler et rétablir.
- **Gomme :** elle efface une partie du trait. Rappuyer dessus passe en mode « trait entier ». Le bout gomme ou le bouton latéral du stylet gomme sans changer d'outil.
- **Lasso :** entourer, puis glisser pour déplacer, ou « Supprimer ».
- **Main posée :** dès qu'un stylet a été vu, le doigt fait défiler et ne trace plus (rejet de la paume). Le réglage « Dessiner au doigt » change ce comportement, et il reste propre à l'appareil.
- **Légende facultative :** elle est lue par les lecteurs d'écran, trouvée par la recherche et transmise à l'assistant.
- **Supprimer le dessin :** la corbeille de la palette, ou Suppr quand le bloc est sélectionné. Le bloc se sélectionne en entier, comme une image.

## Accessibilité
- Chaque outil a un nom lisible par les lecteurs d'écran, et la palette se parcourt au clavier.
- Les cibles font 44 px sur écran tactile.
- Le dessin est annoncé par sa légende, ou à défaut par « Écriture manuscrite, N traits ».

## Pas encore là (« Plus tard »)
- PencilKit et la palette Apple sur iPad (il faut un Mac), Jetpack Ink natif sur Android.
- Recherche dans l'écriture et reconnaissance locale.
- Formes parfaites, fenêtre de zoom, PDF annoté, audio synchronisé.
- Recolorer et copier au lasso.
- Annuler en touchant à 2 doigts, rétablir à 3 doigts.
- Créer un bloc en posant le stylet sous le texte.
- Écriture du bloc en ajout seul.
- Tests de charge automatisés sur des blocs piégés.
- Mesure de la latence sur les 4 plateformes, à faire sur de vrais appareils.
