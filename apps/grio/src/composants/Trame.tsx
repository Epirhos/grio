/**
 * La trame de l'élève (J14) : son sergé unique, tissé depuis une graine.
 * SVG construit par React (jamais d'innerHTML), décoratif : masqué aux lecteurs d'écran.
 */
import { memo, useEffect, useId, useMemo, useState } from "react";
import { couleursEspace, couleursIdentite, graineEspace, teinteDe, tisser, type Affichage, type Identite } from "@grio/core";
import { couleurCss } from "../etat/types";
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

/** Motif tissé brut : graine + trois couleurs. */
export const Motif = memo(function Motif({ graine, couleurs, cellule = 3, className }: { graine: number; couleurs: readonly [string, string, string]; cellule?: number; className?: string }) {
  const id = useId().replace(/:/g, "");
  const { taille, res } = useMemo(() => bandes(graine), [graine]);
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

export const Trame = memo(function Trame({ identite, affichage, cellule = 3, className }: { identite: Identite; affichage: Affichage; cellule?: number; className?: string }) {
  const couleurs = couleursIdentite(identite, estSombre(affichage), teinteDe(affichage.teinte));
  return <Motif graine={identite.graine} couleurs={couleurs} cellule={cellule} {...(className ? { className } : {})} />;
});

/** Trame d'un cours ou d'une activité (J43) : dérivée de la trame de l'élève et de l'espace, dans sa couleur. */
export const TrameEspace = memo(function TrameEspace({ identite, affichage, espace, cellule = 3 }: { identite: Identite; affichage: Affichage; espace: { id: string; couleur?: string | undefined }; cellule?: number }) {
  const [hex, setHex] = useState<string | null>(null);
  const sombre = estSombre(affichage);
  // La couleur de matière est un token CSS : on lit sa valeur calculée pour mélanger vers le fond.
  useEffect(() => {
    const el = document.createElement("span");
    el.style.color = couleurCss(espace.couleur);
    document.body.appendChild(el);
    const m = getComputedStyle(el).color.match(/\d+/g);
    el.remove();
    setHex(m && m.length >= 3 ? "#" + m.slice(0, 3).map((n) => Number(n).toString(16).padStart(2, "0")).join("") : null);
  }, [espace.couleur, sombre]);
  if (!hex) return null;
  const couleurs = couleursEspace(hex, sombre, teinteDe(affichage.teinte), identite.trameCalme);
  return <Motif graine={graineEspace(identite.graine, espace.id)} couleurs={couleurs} cellule={cellule} />;
});
