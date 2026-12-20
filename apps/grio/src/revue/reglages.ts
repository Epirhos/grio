/** Réglages de la revue (propres à cet appareil) et semaines déjà revues. */
import { REVUE_DEFAUT, type ReglageRevue } from "@grio/core";

const CLE = "grio.revue";
export interface ReglagesRevue extends ReglageRevue {
  /** Lundis des semaines revues ou écartées (« Pas cette semaine »). */
  closes: string[];
}

export function lireRevue(): ReglagesRevue {
  try {
    const r = JSON.parse(localStorage.getItem(CLE) ?? "{}") as Partial<ReglagesRevue>;
    const jour = Number.isInteger(r.jour) && r.jour! >= 0 && r.jour! <= 6 ? r.jour! : REVUE_DEFAUT.jour;
    const heure = typeof r.heure === "string" && /^\d\d:\d\d$/.test(r.heure) ? r.heure : REVUE_DEFAUT.heure;
    return { jour, heure, closes: Array.isArray(r.closes) ? r.closes.filter((x) => typeof x === "string").slice(-12) : [] };
  } catch { return { ...REVUE_DEFAUT, closes: [] }; }
}

export function ecrireRevue(r: ReglagesRevue) {
  localStorage.setItem(CLE, JSON.stringify({ ...r, closes: r.closes.slice(-12) }));
  window.dispatchEvent(new Event("grio:revue"));
}

export const fermerSemaine = (lundi: string) => {
  const r = lireRevue();
  if (!r.closes.includes(lundi)) ecrireRevue({ ...r, closes: [...r.closes, lundi] });
};
