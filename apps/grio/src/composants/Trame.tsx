/**
 * La trame de l'élève (J14) : son sergé unique, tissé depuis une graine.
 * SVG construit par React (jamais d'innerHTML), décoratif : masqué aux lecteurs d'écran.
 */
import { memo, useId, useMemo } from "react";
import { couleursTrame, encreDe, teinteDe, tisser, type Affichage, type Identite } from "@grio/core";
import { estSombre } from "../etat/apparence";

/** Cellules regroupées en bandes horizontales de même couleur (beaucoup moins d'éléments). */
function bandes(graine: number) {
  const { taille, cellules } = tisser(graine);
  const res: Array<{ x: number; y: number; l: number; c: number }> = [];
  for (let y = 0; y < taille; y++) {
    let x0 = 0;
    for (let x = 1; x <= taille; x++) {
      const c = cellules[y * taille + x0]!;
      if (x === taille || cellules[y * taille + x] !== c) { res.push({ x: x0, y, l: x - x0, c }); x0 = x; }
    }
  }
  return { taille, res };
}

export const Trame = memo(function Trame({ identite, affichage, cellule = 3, className }: { identite: Identite; affichage: Affichage; cellule?: number; className?: string }) {
  const id = useId().replace(/:/g, "");
  const { taille, res } = useMemo(() => bandes(identite.graine), [identite.graine]);
  const couleurs = couleursTrame(encreDe(identite.encre), estSombre(affichage), teinteDe(affichage.teinte));
  const cote = taille * cellule;
  return (
    <svg className={`trame${className ? ` ${className}` : ""}`} aria-hidden="true" focusable="false" width="100%" height="100%" preserveAspectRatio="none">
      <defs>
        <pattern id={`trame-${id}`} width={cote} height={cote} patternUnits="userSpaceOnUse">
          {res.map((b, i) => <rect key={i} x={b.x * cellule} y={b.y * cellule} width={b.l * cellule} height={cellule} fill={couleurs[b.c]} />)}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#trame-${id})`} />
    </svg>
  );
});
