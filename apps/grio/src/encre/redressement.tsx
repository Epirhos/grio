/**
 * Geste « garder appuyé pour redresser » (J46, ADR 0043), commun à la planche et aux blocs d'écriture.
 * Souris, doigt et stylet : à la fin d'un trait, rester immobile 400 ms → la forme reconnue remplace le trait.
 * Ctrl Z (ou Annuler) rend le trait d'origine, puisque c'est un seul trait posé.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { MAINTIEN_FORME_MS, NOMS_FORME, TOLERANCE_MAINTIEN_PX, reconnaitreForme, type Forme, type PointEncre } from "@grio/core";

export function useRedressement() {
  const minuteur = useRef(0);
  const ancre = useRef<{ x: number; y: number } | null>(null);
  const [etiquette, setEtiquette] = useState<{ texte: string; x: number; y: number } | null>(null);
  const effacer = useRef(0);
  useEffect(() => () => { window.clearTimeout(minuteur.current); window.clearTimeout(effacer.current); }, []);

  /**
   * À appeler à l'appui puis à chaque mouvement, avec la position écran.
   * `essayer` est rappelé après 400 ms d'immobilité : il renvoie les points du trait en cours.
   */
  const suivre = useCallback((x: number, y: number, essayer: () => { points: PointEncre[]; poser: (r: { forme: Forme; points: PointEncre[] }) => void } | null) => {
    const a = ancre.current;
    if (a && Math.hypot(x - a.x, y - a.y) <= TOLERANCE_MAINTIEN_PX) return;
    ancre.current = { x, y };
    window.clearTimeout(minuteur.current);
    minuteur.current = window.setTimeout(() => {
      const t = essayer();
      if (!t) return;
      const r = reconnaitreForme(t.points);
      if (!r) return;
      t.poser(r);
      navigator.vibrate?.(8);
      window.clearTimeout(effacer.current);
      setEtiquette({ texte: NOMS_FORME[r.forme], x, y });
    }, MAINTIEN_FORME_MS);
  }, []);

  const finir = useCallback(() => {
    window.clearTimeout(minuteur.current);
    ancre.current = null;
    effacer.current = window.setTimeout(() => setEtiquette(null), 900);
  }, []);

  const vue = etiquette ? <div className="forme-reconnue" style={{ left: etiquette.x, top: etiquette.y }} role="status">{etiquette.texte}</div> : null;
  return { suivre, finir, vue };
}
