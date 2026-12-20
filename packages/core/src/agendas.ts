/**
 * Agendas (T2, J34, ADR 0031) : d'où vient un créneau. L'agenda d'un créneau est sa `sourceId` :
 * « manuel » = Mes créneaux, un abonnement ou un fichier .ics importé = un agenda.
 * Logique pure : liste des agendas présents, couleur proposée, filtres, chevauchements entre agendas.
 */
import type { Abonnement } from "./abonnement.js";
import type { Creneau, Id } from "./model.js";
import { chevauchent } from "./planning.js";

export const AGENDA_MANUEL = "manuel";
/** Palette des agendas : mêmes jetons que les cours (couleurs de `tokens.css`). */
export const COULEURS_AGENDA = ["teal", "amber", "violet", "green", "rose", "indigo", "orange", "cyan", "lime", "fuchsia", "blue", "slate"] as const;

/** Réglage d'un agenda (nom, couleur), transféré entre appareils. */
export interface Agenda { id: Id; nom: string; couleur: string; hlc?: string; sync?: string }
export interface AgendaVu { id: Id; nom: string; couleur: string; nb: number; abonnement: boolean }

/** « ics:emploi-du-temps-l2 » → « Emploi du temps l2 ». */
function nomDeSource(id: string): string {
  const s = id.replace(/^ics:/, "").replace(/-/g, " ").trim();
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : "Agenda importé";
}

/** Agendas présents (au moins un créneau, ou un abonnement), « Mes créneaux » en premier, couleur toujours définie. */
export function agendasDe(creneaux: readonly Pick<Creneau, "sourceId">[], abonnements: readonly Pick<Abonnement, "id" | "nom">[], reglages: readonly Agenda[]): AgendaVu[] {
  const nb = new Map<string, number>();
  for (const c of creneaux) nb.set(c.sourceId || AGENDA_MANUEL, (nb.get(c.sourceId || AGENDA_MANUEL) ?? 0) + 1);
  for (const a of abonnements) if (!nb.has(a.id)) nb.set(a.id, 0);
  if (!nb.has(AGENDA_MANUEL)) nb.set(AGENDA_MANUEL, 0);
  const ids = [AGENDA_MANUEL, ...[...nb.keys()].filter((id) => id !== AGENDA_MANUEL).sort()];
  const prises = new Set(reglages.filter((r) => ids.includes(r.id)).map((r) => r.couleur));
  const libres = COULEURS_AGENDA.filter((c) => !prises.has(c));
  let k = 0;
  return ids.map((id) => {
    const r = reglages.find((x) => x.id === id);
    const ab = abonnements.find((a) => a.id === id);
    const nom = r?.nom || (id === AGENDA_MANUEL ? "Mes créneaux" : ab?.nom || nomDeSource(id));
    const couleur = r?.couleur ?? (libres[k++ % Math.max(1, libres.length)] ?? COULEURS_AGENDA[0]);
    return { id, nom, couleur, nb: nb.get(id) ?? 0, abonnement: !!ab };
  });
}

/** Plusieurs agendas ? Sinon, rien à montrer (ni menu, ni liseré). */
export const plusieursAgendas = (a: readonly AgendaVu[]) => a.filter((x) => x.nb > 0 || x.abonnement).length > 1;

export function filtrerParAgendas<T extends Pick<Creneau, "sourceId">>(creneaux: readonly T[], masques: ReadonlySet<string>): T[] {
  return masques.size ? creneaux.filter((c) => !masques.has(c.sourceId || AGENDA_MANUEL)) : [...creneaux];
}

/**
 * Créneaux qui se chevauchent et méritent d'être signalés : entre deux agendas différents, ou entre deux créneaux
 * saisis à la main. Deux cours d'un même emploi du temps importé (groupes de TD parallèles) ne le sont pas.
 */
export function chevauchementsSignales(creneaux: readonly Creneau[]): Set<Id> {
  const res = new Set<Id>();
  for (let i = 0; i < creneaux.length; i++) for (let j = i + 1; j < creneaux.length; j++) {
    const a = creneaux[i]!, b = creneaux[j]!;
    const sa = a.sourceId || AGENDA_MANUEL, sb = b.sourceId || AGENDA_MANUEL;
    if ((sa !== sb || sa === AGENDA_MANUEL) && chevauchent(a, b)) { res.add(a.id); res.add(b.id); }
  }
  return res;
}

export function agendaValide(x: unknown): x is Agenda {
  if (typeof x !== "object" || x === null) return false;
  const o = x as Record<string, unknown>;
  return typeof o.id === "string" && o.id.length <= 200 && typeof o.nom === "string" && o.nom.length <= 60
    && typeof o.couleur === "string" && (COULEURS_AGENDA as readonly string[]).includes(o.couleur);
}
