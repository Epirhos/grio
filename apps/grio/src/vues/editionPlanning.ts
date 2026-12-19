/**
 * Planning à la main (J6) : historique d'annulation et geste de glisser.
 *
 * - Un seul historique : chaque modification est un `Changement` réversible (@grio/core).
 *   Il vit en mémoire, le temps de rester sur le Planning (dit à l'élève dans « Annuler »).
 * - Glisser : souris et stylet démarrent au premier mouvement ; au doigt, un toucher
 *   sélectionne et un appui long (350 ms) saisit le créneau, pour ne pas gêner le défilement.
 */
import { useEffect, useRef, useState } from "react";
import { aimanter, inverser, type Changement } from "@grio/core";
import { useEtat } from "../etat/magasin";

const NIVEAUX = 20;

export function useHistorique() {
  const { envoyer } = useEtat();
  const passe = useRef<Changement[]>([]);
  const futur = useRef<Changement[]>([]);
  const [, forcer] = useState(0);
  const vide = (ch: Changement) => !ch.ajoutes.length && !ch.retires.length && !ch.modifies.length;

  return {
    faire(ch: Changement) {
      if (vide(ch)) return false;
      envoyer({ type: "changer_creneaux", changement: ch });
      passe.current = [...passe.current.slice(-(NIVEAUX - 1)), ch];
      futur.current = [];
      forcer((n) => n + 1);
      return true;
    },
    annuler(): Changement | null {
      const ch = passe.current.pop();
      if (!ch) return null;
      envoyer({ type: "changer_creneaux", changement: inverser(ch) });
      futur.current.push(ch);
      forcer((n) => n + 1);
      return ch;
    },
    retablir(): Changement | null {
      const ch = futur.current.pop();
      if (!ch) return null;
      envoyer({ type: "changer_creneaux", changement: ch });
      passe.current.push(ch);
      forcer((n) => n + 1);
      return ch;
    },
    get peutAnnuler() { return passe.current.length > 0; },
    get peutRetablir() { return futur.current.length > 0; },
  };
}

export interface Depot { id: string; mode: "deplacer" | "taille"; jour: string; minutes: number }

interface Saisie {
  id: string;
  mode: "deplacer" | "taille";
  pointeur: number;
  doigt: boolean;
  x0: number;
  y0: number;
  /** Écart vertical entre le pointeur et le haut du créneau. */
  dy: number;
  actif: boolean;
  minuteur?: number;
}

/**
 * @param grille élément contenant les `.colonne[data-jour]`
 * @param debutJour minutes du haut de la grille (7 h = 420)
 * @param pxHeure hauteur d'une heure en pixels
 * @param deposer appelé au lâcher, avec le jour et les minutes aimantées au quart d'heure
 */
export function useGlisser(grille: React.RefObject<HTMLElement | null>, debutJour: number, pxHeure: number, deposer: (d: Depot) => void) {
  const saisie = useRef<Saisie | null>(null);
  const [fantome, setFantome] = useState<Depot | null>(null);
  /** Vrai juste après un glisser : le clic qui suit ne doit pas basculer la sélection. */
  const vientDeGlisser = useRef(false);

  const position = (x: number, y: number, s: Saisie): Depot | null => {
    const cols = Array.from(grille.current?.querySelectorAll<HTMLElement>(".colonne[data-jour]") ?? []);
    const col = cols.find((c) => { const r = c.getBoundingClientRect(); return x >= r.left && x < r.right; })
      ?? (s.mode === "taille" ? cols.find((c) => c.dataset.jour === fantomeRef.current?.jour) : undefined);
    if (!col) return null;
    const r = col.getBoundingClientRect();
    const minutes = debutJour + aimanter(((y - r.top - (s.mode === "deplacer" ? s.dy : 0)) / pxHeure) * 60);
    return { id: s.id, mode: s.mode, jour: col.dataset.jour!, minutes };
  };
  const fantomeRef = useRef<Depot | null>(null);
  fantomeRef.current = fantome;

  // Au doigt, une fois le créneau saisi, empêcher la page de défiler.
  useEffect(() => {
    const bloquer = (e: TouchEvent) => { if (saisie.current?.actif) e.preventDefault(); };
    window.addEventListener("touchmove", bloquer, { passive: false });
    return () => window.removeEventListener("touchmove", bloquer);
  }, []);

  const fin = () => {
    const s = saisie.current;
    if (s?.minuteur) clearTimeout(s.minuteur);
    saisie.current = null;
    setFantome(null);
  };

  return {
    fantome,
    vientDeGlisser,
    saisiId: fantome?.id ?? null,
    proprietes(id: string, mode: "deplacer" | "taille", jour: string) {
      return {
        onPointerDown(e: React.PointerEvent<HTMLElement>) {
          if (e.button !== 0) return;
          if (mode === "taille") e.stopPropagation();
          const cible = (mode === "taille" ? e.currentTarget.parentElement : e.currentTarget) as HTMLElement;
          const s: Saisie = {
            id, mode, pointeur: e.pointerId, doigt: e.pointerType === "touch",
            x0: e.clientX, y0: e.clientY, dy: e.clientY - cible.getBoundingClientRect().top, actif: false,
          };
          saisie.current = s;
          if (s.doigt) {
            s.minuteur = window.setTimeout(() => {
              if (saisie.current !== s) return;
              s.actif = true;
              navigator.vibrate?.(10);
              setFantome(position(s.x0, s.y0, s) ?? { id, mode, jour, minutes: 0 });
            }, 350);
          }
        },
        onPointerMove(e: React.PointerEvent<HTMLElement>) {
          const s = saisie.current;
          if (!s || s.pointeur !== e.pointerId) return;
          const bouge = Math.hypot(e.clientX - s.x0, e.clientY - s.y0);
          if (!s.actif) {
            if (s.doigt) { if (bouge > 8) fin(); return; } // c'est un défilement
            if (bouge < 4) return;
            s.actif = true;
            e.currentTarget.setPointerCapture(e.pointerId);
          }
          const p = position(e.clientX, e.clientY, s);
          if (p) setFantome(p);
        },
        onPointerUp(e: React.PointerEvent<HTMLElement>) {
          const s = saisie.current;
          if (!s || s.pointeur !== e.pointerId) return;
          const p = s.actif ? position(e.clientX, e.clientY, s) ?? fantomeRef.current : null;
          if (s.actif) {
            vientDeGlisser.current = true;
            setTimeout(() => { vientDeGlisser.current = false; }, 0);
          }
          fin();
          if (p) deposer(p);
        },
        onPointerCancel: fin,
      };
    },
  };
}
