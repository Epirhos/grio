/**
 * Réglages « Assistant IA », rangés dans grio.json sous `ia` (ADR 0008).
 * Fermé par défaut : réglages absents, illisibles ou incohérents = accès coupé.
 */
export interface ReglagesIA {
  actif: boolean;
  /** « tous » ou la liste des cours (ids d'espaces) que l'assistant peut lire. */
  cours: "tous" | string[];
  /** Mode examen : accès coupé jusqu'à cette date (engagement personnel, pas un outil anti-triche). */
  examenJusqua?: string;
  /** Date à laquelle l'élève a lu l'écran d'information et activé l'accès. */
  accepteLe?: string;
}

export function lireReglages(brut: unknown): ReglagesIA | null {
  if (!brut || typeof brut !== "object") return null;
  const r = brut as Record<string, unknown>;
  if (r.actif !== true) return null;
  if (typeof r.accepteLe !== "string" || Number.isNaN(Date.parse(r.accepteLe))) return null;
  let cours: ReglagesIA["cours"];
  if (r.cours === "tous") cours = "tous";
  else if (Array.isArray(r.cours) && r.cours.every((c) => typeof c === "string")) cours = r.cours as string[];
  else return null;
  const res: ReglagesIA = { actif: true, cours, accepteLe: r.accepteLe };
  if (r.examenJusqua !== undefined) {
    if (typeof r.examenJusqua !== "string" || Number.isNaN(Date.parse(r.examenJusqua))) return null;
    res.examenJusqua = r.examenJusqua;
  }
  return res;
}

export type Refus = "desactive" | "examen";

/** Pourquoi l'accès est refusé, ou null s'il est ouvert. */
export function refus(r: ReglagesIA | null, maintenant: Date): Refus | null {
  if (!r) return "desactive";
  if (r.examenJusqua && Date.parse(r.examenJusqua) > maintenant.getTime()) return "examen";
  return null;
}

export const MESSAGE_REFUS: Record<Refus, string> = {
  desactive: "L'accès de l'assistant à Grio est désactivé. L'élève peut l'activer dans Grio > Réglages > Assistant IA.",
  examen: "L'élève a activé le mode examen dans Grio : l'accès de l'assistant est coupé pour le moment. Ne pas insister ni proposer de contournement.",
};
