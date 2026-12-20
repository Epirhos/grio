/**
 * Compagnon (J45, ADR 0042) : la petite fenêtre toujours visible sur l'ordinateur.
 * Elle ne lit pas le coffre. La fenêtre principale lui envoie une vue réduite (ce qu'il faut voir),
 * et elle renvoie des actions fermées, revalidées ici avant d'être appliquées.
 */

export interface CreneauCompagnon { titre: string; debut: string; fin: string; tacheId?: string; espaceId?: string; couleur?: string }
export interface FocusCompagnon { titre: string; debut: string; minutes: number }

export interface VueCompagnon {
  /** Prochain pas du jour (créneau en cours ou suivant), ou rien. */
  prochain?: CreneauCompagnon;
  /** Focus en cours : la fin se calcule depuis le début, donc le minuteur survit à tout. */
  focus?: FocusCompagnon;
  /** Idées mises de côté pendant le focus en cours. */
  idees: number;
  /** Tâches ouvertes à rendre dans les 7 jours. */
  aFaire: number;
}

export type ActionCompagnon =
  | { type: "demander" }
  | { type: "focus_demarrer" }
  | { type: "focus_terminer" }
  | { type: "ouvrir" };

export const TITRE_MAX = 120;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})?$/;
/** Clé de couleur de cours (« blue », « teal »…), rendue par le compagnon avec ses propres jetons. */
const COULEUR = /^[a-z]{2,12}$/;
const ID = /^[A-Za-z0-9_-]{1,64}$/;

const court = (t: string) => t.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, TITRE_MAX);

/** Prochain pas : le premier créneau du jour qui n'est pas fini. */
export function prochainCreneau<T extends { debut: string; fin: string }>(duJour: T[], maintenant: number): T | undefined {
  return [...duJour].sort((a, b) => Date.parse(a.debut) - Date.parse(b.debut)).find((c) => Date.parse(c.fin) > maintenant);
}

/** Secondes restantes d'un focus (0 quand il est fini). */
export function restantFocus(f: FocusCompagnon, maintenant: number): number {
  const fin = Date.parse(f.debut) + f.minutes * 60000;
  return Math.max(0, Math.round((fin - maintenant) / 1000));
}

/** « 24:05 », ou « 1 h 05 » au-delà d'une heure. */
export function minuteur(secondes: number): string {
  const s = Math.max(0, Math.round(secondes));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return h ? `${h} h ${String(m).padStart(2, "0")}` : `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

/** Vue reçue par le compagnon : tout est revalidé et raccourci (elle vient d'une autre fenêtre). */
export function vueCompagnonValide(x: unknown): VueCompagnon | null {
  if (!x || typeof x !== "object") return null;
  const v = x as Record<string, unknown>;
  const entier = (n: unknown) => (typeof n === "number" && Number.isInteger(n) && n >= 0 && n < 10000 ? n : null);
  const idees = entier(v.idees), aFaire = entier(v.aFaire);
  if (idees === null || aFaire === null) return null;
  const res: VueCompagnon = { idees, aFaire };
  const p = v.prochain as Record<string, unknown> | undefined;
  if (p !== undefined) {
    if (!p || typeof p.titre !== "string" || typeof p.debut !== "string" || typeof p.fin !== "string" || !ISO.test(p.debut) || !ISO.test(p.fin)) return null;
    res.prochain = { titre: court(p.titre) || "Sans titre", debut: p.debut, fin: p.fin };
    if (typeof p.tacheId === "string" && ID.test(p.tacheId)) res.prochain.tacheId = p.tacheId;
    if (typeof p.espaceId === "string" && ID.test(p.espaceId)) res.prochain.espaceId = p.espaceId;
    if (typeof p.couleur === "string" && COULEUR.test(p.couleur)) res.prochain.couleur = p.couleur;
  }
  const f = v.focus as Record<string, unknown> | undefined;
  if (f !== undefined) {
    if (!f || typeof f.titre !== "string" || typeof f.debut !== "string" || !ISO.test(f.debut) || typeof f.minutes !== "number" || !(f.minutes > 0 && f.minutes <= 240)) return null;
    res.focus = { titre: court(f.titre) || "Focus", debut: f.debut, minutes: f.minutes };
  }
  return res;
}

/** Action reçue du compagnon : seules quatre formes passent, sans aucun autre champ. */
export function actionCompagnonValide(x: unknown): ActionCompagnon | null {
  if (!x || typeof x !== "object") return null;
  const a = x as Record<string, unknown>;
  if (Object.keys(a).length !== 1) return null;
  return a.type === "demander" || a.type === "focus_demarrer" || a.type === "focus_terminer" || a.type === "ouvrir" ? { type: a.type } : null;
}

/** Phrase courte et lisible par un lecteur d'écran, pour l'état du compagnon. */
export function resumeCompagnon(v: VueCompagnon, maintenant: number): string {
  if (v.focus) {
    const r = restantFocus(v.focus, maintenant);
    return r ? `Focus sur « ${v.focus.titre} », ${Math.ceil(r / 60)} min restantes.` : `Focus sur « ${v.focus.titre} » terminé.`;
  }
  if (v.prochain) return `Prochain pas : « ${v.prochain.titre} ».`;
  return "Rien de prévu pour l'instant.";
}
