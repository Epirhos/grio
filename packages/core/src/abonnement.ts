/**
 * Abonnement à un emploi du temps (J15, ADR 0013) : logique pure.
 * - Chaque créneau importé reçoit un identifiant stable dérivé de son occurrence iCal :
 *   une actualisation remplace sans casser les liens des notes et des tâches.
 * - Une actualisation n'efface jamais tout : calendrier vide refusé, grosse disparition à confirmer.
 */
import type { CalendrierIcs } from "./ics.js";
import type { Creneau, Espace, Id, IsoDateTime } from "./model.js";

/** Abonnement partagé entre appareils (le lien est un secret : jamais montré en entier, jamais à l'IA). */
export interface Abonnement {
  id: Id;
  nom: string;
  url: string;
  /** Intitulé de cours → espace choisi par l'élève ("" = sans espace). */
  correspondances: Record<string, Id>;
  ajouteLe: IsoDateTime;
  hlc?: string;
  sync?: string;
}

/** État propre à l'appareil (pas synchronisé : il change à chaque actualisation). */
export interface EtatAbonnement {
  reussiLe?: IsoDateTime;
  echecDepuis?: IsoDateTime;
  message?: string;
}

/** Empreinte courte et stable (FNV-1a 53 bits, base 36). */
export function empreinteCourte(s: string): string {
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ c, 0x5bd1e995) >>> 0;
  }
  return ((h2 & 0x1fffff) * 0x100000000 + h1).toString(36);
}

/** Lien d'abonnement accepté ? (webcal → https ; le natif revérifie tout, adresses comprises). */
export function normaliserLien(brut: string): { ok: true; url: string } | { ok: false; raison: string } {
  let t = brut.trim();
  if (/^webcals?:\/\//i.test(t)) t = "https://" + t.replace(/^webcals?:\/\//i, "");
  let u: URL;
  try { u = new URL(t); } catch { return { ok: false, raison: "Ce n'est pas un lien valide." }; }
  if (u.protocol !== "https:") return { ok: false, raison: "Seuls les liens sécurisés (https ou webcal) sont acceptés." };
  if (u.username || u.password) return { ok: false, raison: "Le lien ne doit pas contenir d'identifiant ni de mot de passe." };
  if (t.length > 2048) return { ok: false, raison: "Lien trop long." };
  return { ok: true, url: u.toString() };
}

/** Ce qu'on montre du lien : le site seulement (« edt.univ.fr ••• »). */
export function lienMasque(url: string): string {
  try { return `${new URL(url).hostname} •••`; } catch { return "•••"; }
}

/** Créneaux d'un calendrier, avec identifiants stables et espaces choisis (ou devinés pour un intitulé nouveau). */
export function creneauxDepuis(
  cal: CalendrierIcs, sourceId: Id, correspondances: Record<string, Id>,
  typePour: (espaceId: Id | undefined) => Creneau["type"], deviner?: (titre: string) => Id | undefined,
): Creneau[] {
  const vus = new Map<string, number>();
  return cal.evenements.map((ev) => {
    let cle = `${sourceId}|${ev.occurrence}`;
    const n = vus.get(cle) ?? 0;
    vus.set(cle, n + 1);
    if (n) cle += `#${n}`; // UID dupliqué par un calendrier mal formé
    const espaceId = ev.titre in correspondances ? correspondances[ev.titre] || undefined : deviner?.(ev.titre);
    return {
      id: `ics-${empreinteCourte(cle)}`, titre: ev.titre, debut: ev.debut, fin: ev.fin, sourceId,
      type: typePour(espaceId), ...(espaceId ? { espaceId } : {}),
    };
  });
}

export interface Changements { ajoutes: number; retires: number; deplaces: number; renommes: number }

export function comparer(anciens: readonly Creneau[], nouveaux: readonly Creneau[]): Changements {
  const avant = new Map(anciens.map((c) => [c.id, c]));
  const res: Changements = { ajoutes: 0, retires: 0, deplaces: 0, renommes: 0 };
  const ids = new Set<string>();
  for (const c of nouveaux) {
    ids.add(c.id);
    const a = avant.get(c.id);
    if (!a) res.ajoutes++;
    else if (a.debut !== c.debut || a.fin !== c.fin) res.deplaces++;
    else if (a.titre !== c.titre) res.renommes++;
  }
  for (const a of anciens) if (!ids.has(a.id)) res.retires++;
  return res;
}

/** Appliquer seul, refuser (vide) ou demander à l'élève (plus de la moitié disparaît). */
export function decision(anciens: readonly Creneau[], nouveaux: readonly Creneau[]): "appliquer" | "vide" | "confirmer" {
  if (!nouveaux.length && anciens.length) return "vide";
  const { retires } = comparer(anciens, nouveaux);
  if (anciens.length >= 4 && retires > anciens.length / 2) return "confirmer";
  return "appliquer";
}

const pluriel = (n: number, mot: string, accord = "s") => `${n} ${mot}${n > 1 ? accord : ""}`;

/** « 2 cours déplacés · 1 ajouté », ou "" si rien n'a changé. */
export function resumeChangements(c: Changements): string {
  const p: string[] = [];
  if (c.deplaces) p.push(`${c.deplaces} cours déplacé${c.deplaces > 1 ? "s" : ""}`);
  if (c.ajoutes) p.push(pluriel(c.ajoutes, "ajouté"));
  if (c.retires) p.push(pluriel(c.retires, "retiré"));
  if (c.renommes) p.push(pluriel(c.renommes, "renommé"));
  return p.join(" · ");
}

export const INTERVALLE_ACTUALISATION = 6 * 3600_000;
export const SEUIL_VERIFIER = 7 * 86400_000;

export const doitActualiser = (e: EtatAbonnement | undefined, maintenant: number) =>
  !e?.reussiLe || maintenant - Date.parse(e.reussiLe) >= INTERVALLE_ACTUALISATION;

const depuis = (ms: number) => {
  const min = Math.round(ms / 60_000);
  if (min < 1) return "à l'instant";
  if (min < 60) return `il y a ${min} min`;
  const h = Math.round(min / 60);
  if (h < 48) return `il y a ${h} h`;
  return `il y a ${Math.round(h / 24)} jours`;
};

/** Phrase d'état honnête et calme ; `verifier` quand le lien semble mort depuis une semaine. */
export function etatLisible(e: EtatAbonnement | undefined, maintenant: number): { texte: string; verifier: boolean } {
  const ok = e?.reussiLe ? `Actualisé ${depuis(maintenant - Date.parse(e.reussiLe))}` : "Jamais actualisé";
  if (!e?.echecDepuis) return { texte: ok, verifier: false };
  const verifier = maintenant - Date.parse(e.echecDepuis) >= SEUIL_VERIFIER;
  return { texte: verifier ? `${e.message ?? "Actualisation impossible"} · vérifie le lien` : `Dernière version gardée · ${(e.message ?? "Pas de connexion").replace(/\.$/, "")}`, verifier };
}

/** Lecture stricte d'un abonnement venant d'une archive. */
export function abonnementValide(x: unknown): x is Abonnement {
  if (typeof x !== "object" || x === null) return false;
  const a = x as Record<string, unknown>;
  if (typeof a.nom !== "string" || a.nom.length > 200 || typeof a.url !== "string" || typeof a.ajouteLe !== "string") return false;
  if (!normaliserLien(a.url).ok) return false;
  const c = a.correspondances;
  if (typeof c !== "object" || c === null || Array.isArray(c)) return false;
  const v = Object.entries(c);
  return v.length <= 2000 && v.every(([k, id]) => k.length <= 300 && typeof id === "string" && id.length <= 120);
}

/** Retire les abonnements d'une liste d'espaces (pour un « sans espace » sûr si l'espace a disparu). */
export const espaceConnu = (id: Id | undefined, espaces: readonly Espace[]) => !!id && espaces.some((e) => e.id === id && !e.archive);
