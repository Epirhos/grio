/**
 * Rappels bienveillants (J21, ADR 0018) : quoi rappeler, quand, et lesquels garder.
 * Pur et testable : l'heure locale passe par deux fonctions fournies par l'appli
 * (`instant` et `local`), ce qui rend les changements d'heure corrects et testables.
 */
import type { Creneau, Tache } from "./model.js";

export type SorteRappel = "echeance" | "cours" | "matin";

export interface OptionsRappels {
  echeance: boolean;
  cours: boolean;
  /** Heure du rappel du matin (« 07:45 »), ou null si désactivé. */
  matin: string | null;
  /** Heures calmes : aucun rappel entre ces deux heures locales. */
  calmeDebut: string;
  calmeFin: string;
}

export const OPTIONS_RAPPELS_DEFAUT: OptionsRappels = { echeance: true, cours: true, matin: null, calmeDebut: "21:00", calmeFin: "07:30" };
export const BUDGET_JOUR = 2;
export const HORIZON_HEURES = 36;
const AVANT_COURS_MIN = 15;
const FENETRE_REGROUPEMENT_MIN = 10;

export interface ContexteRappels {
  maintenant: number;
  /** Date + heure locales → instant (ms). */
  instant: (date: string, heure: string) => number;
  /** Instant → date et heure locales. */
  local: (ms: number) => { date: string; heure: string };
  taches: readonly Tache[];
  creneaux: readonly Creneau[];
  /** Cours (espaceId) → nombre de questions de la dernière note, avant cet instant. */
  questionsAvant: (espaceId: string, avant: number) => number;
  espaces: ReadonlyArray<{ id: string; nom: string }>;
  /** Séances de focus prévues ou en cours : aucun rappel pendant. */
  seances: ReadonlyArray<{ debut: number; fin: number }>;
  options: OptionsRappels;
}

export interface Rappel {
  /** Identifiant stable (même objet, même rappel) sur 31 bits, pour la programmation Android. */
  id: number;
  cle: string;
  sorte: SorteRappel;
  quand: number;
  titre: string;
  corps: string;
  /** Seule donnée transportée par l'action : vérifiée à l'arrivée. */
  tacheId?: string;
}

export interface Ecarte { cle: string; sorte: SorteRappel; quand: number; titre: string; raison: "calme" | "seance" | "budget" | "pendant_cours" }

const PRIORITE: Record<SorteRappel, number> = { echeance: 0, cours: 1, matin: 2 };

export function idStable(cle: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < cle.length; i++) { h ^= cle.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 1) || 1;
}

const minutes = (h: string) => { const [a, b] = h.split(":").map(Number); return (a ?? 0) * 60 + (b ?? 0); };

/** Vrai si l'heure locale tombe dans les heures calmes (plage qui peut passer minuit). */
export function dansCalme(heure: string, o: Pick<OptionsRappels, "calmeDebut" | "calmeFin">): boolean {
  const m = minutes(heure), d = minutes(o.calmeDebut), f = minutes(o.calmeFin);
  return d <= f ? m >= d && m < f : m >= d || m < f;
}

function veille(date: string): string {
  const [a, m, j] = date.split("-").map(Number);
  const d = new Date(Date.UTC(a ?? 1970, (m ?? 1) - 1, (j ?? 1) - 1));
  return d.toISOString().slice(0, 10);
}
function lendemain(date: string, n = 1): string {
  const [a, m, j] = date.split("-").map(Number);
  return new Date(Date.UTC(a ?? 1970, (m ?? 1) - 1, (j ?? 1) + n)).toISOString().slice(0, 10);
}

const JOURS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
const hLisible = (h: string) => h.endsWith(":00") ? `${Number(h.slice(0, 2))} h` : `${Number(h.slice(0, 2))} h ${h.slice(3)}`;
function quandLisible(ech: { date: string; heure: string }, depuis: string): string {
  if (ech.date === depuis) return `Aujourd'hui ${hLisible(ech.heure)}`;
  if (ech.date === lendemain(depuis)) return `Demain ${hLisible(ech.heure)}`;
  const [a, m, j] = ech.date.split("-").map(Number);
  return `${JOURS[new Date(Date.UTC(a!, m! - 1, j!)).getUTCDay()]} ${j} ${hLisible(ech.heure)}`;
}
const duree = (min: number) => (min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60}` : ""}` : `${min} min`);

/** Minutes de créneaux prévus pour une tâche (avant l'échéance). */
export function minutesPlanifiees(t: Tache, creneaux: readonly Creneau[]): number {
  const limite = t.echeance ? Date.parse(t.echeance) : Infinity;
  return creneaux.filter((c) => c.tacheId === t.id && Date.parse(c.debut) < limite)
    .reduce((s, c) => s + Math.max(0, (Date.parse(c.fin) - Date.parse(c.debut)) / 60000), 0);
}

/** « Non planifié » : les créneaux prévus couvrent moins que la durée estimée (ou rien, sans estimation). */
export function nonPlanifiee(t: Tache, creneaux: readonly Creneau[]): boolean {
  const prevu = minutesPlanifiees(t, creneaux);
  return t.dureeEstimee ? prevu < t.dureeEstimee : prevu === 0;
}

function candidats(c: ContexteRappels): Rappel[] {
  const res: Rappel[] = [];
  const fin = c.maintenant + HORIZON_HEURES * 3600_000;
  const auj = c.local(c.maintenant).date;
  const ajouter = (r: Omit<Rappel, "id">) => { if (r.quand > c.maintenant && r.quand <= fin) res.push({ ...r, id: idStable(r.cle) }); };

  if (c.options.echeance) {
    for (const t of c.taches) {
      if (!t.echeance || t.etat === "fait" || t.etat === "abandonne" || !nonPlanifiee(t, c.creneaux)) continue;
      const e = Date.parse(t.echeance);
      if (e <= c.maintenant) continue;
      const el = c.local(e);
      // Veille 18 h ; sinon 3 h avant ; dans les heures calmes → la veille au soir, avant le calme.
      const options = [c.instant(veille(el.date), "18:00"), e - 3 * 3600_000];
      let quand = options.find((q) => q > c.maintenant && q < e);
      if (quand !== undefined && dansCalme(c.local(quand).heure, c.options)) {
        const l = c.local(quand);
        const soir = minutes(l.heure) >= minutes(c.options.calmeDebut) ? l.date : veille(l.date);
        const repli = c.instant(soir, c.options.calmeDebut) - 30 * 60_000;
        quand = repli > c.maintenant && repli < e ? repli : undefined;
      }
      if (quand === undefined) continue;
      const reste = t.dureeEstimee ? t.dureeEstimee - minutesPlanifiees(t, c.creneaux) : 0;
      ajouter({
        cle: `echeance|${t.id}|${t.echeance}`, sorte: "echeance", quand, tacheId: t.id,
        titre: `${quandLisible(el, c.local(quand).date)} : ${t.titre}`,
        corps: reste > 0 ? `${duree(reste)} prévues, on les place ?` : "On lui trouve un moment ?",
      });
    }
  }

  if (c.options.cours) {
    for (const cr of c.creneaux) {
      if (cr.type !== "cours" || !cr.espaceId) continue;
      const debut = Date.parse(cr.debut);
      const n = c.questionsAvant(cr.espaceId, debut);
      if (!n) continue;
      const nom = c.espaces.find((e) => e.id === cr.espaceId)?.nom ?? cr.titre;
      ajouter({
        cle: `cours|${cr.id}|${cr.debut}`, sorte: "cours", quand: debut - AVANT_COURS_MIN * 60_000,
        titre: `${nom} dans ${AVANT_COURS_MIN} min`,
        corps: `${n} question${n > 1 ? "s" : ""} de la dernière fois, de mémoire ?`,
      });
    }
  }

  if (c.options.matin) {
    for (const date of [auj, lendemain(auj)]) {
      const quand = c.instant(date, c.options.matin);
      const debutJour = c.instant(date, "00:00"), finJour = c.instant(lendemain(date), "00:00");
      const coursDuJour = c.creneaux.filter((x) => Date.parse(x.debut) >= quand && Date.parse(x.debut) < finJour)
        .sort((a, b) => Date.parse(a.debut) - Date.parse(b.debut));
      const aRendre = c.taches.filter((t) => t.echeance && t.etat !== "fait" && t.etat !== "abandonne"
        && Date.parse(t.echeance) >= debutJour && Date.parse(t.echeance) < finJour + 2 * 86400_000)
        .sort((a, b) => a.echeance!.localeCompare(b.echeance!));
      const premier = coursDuJour[0];
      if (!premier && !aRendre.length) continue;
      const morceaux = [
        premier && `${premier.titre} à ${hLisible(c.local(Date.parse(premier.debut)).heure)}`,
        aRendre[0] && `à rendre : ${aRendre[0].titre} (${quandLisible(c.local(Date.parse(aRendre[0].echeance!)), date).toLowerCase()})`,
      ].filter(Boolean);
      ajouter({ cle: `matin|${date}`, sorte: "matin", quand, titre: "Aujourd'hui", corps: morceaux.join(" · ") });
    }
  }
  return res;
}

/**
 * Rappels à programmer dans les 36 prochaines heures, et ceux écartés (journal visible).
 * Règles : heures calmes, pas pendant une séance ni pendant un créneau (rappel « cours »),
 * regroupement à 10 min près (un groupe compte pour 1), 2 par jour civil local, priorité
 * échéance > cours > matin.
 */
export function planifierRappels(c: ContexteRappels): { rappels: Rappel[]; ecartes: Ecarte[] } {
  const ecartes: Ecarte[] = [];
  const ecarter = (r: Rappel, raison: Ecarte["raison"]) => ecartes.push({ cle: r.cle, sorte: r.sorte, quand: r.quand, titre: r.titre, raison });
  const gardes: Rappel[] = [];
  for (const r of candidats(c)) {
    if (dansCalme(c.local(r.quand).heure, c.options)) { ecarter(r, "calme"); continue; }
    if (c.seances.some((s) => r.quand >= s.debut && r.quand < s.fin)) { ecarter(r, "seance"); continue; }
    if (r.sorte === "cours" && c.creneaux.some((x) => Date.parse(x.debut) <= r.quand && r.quand < Date.parse(x.fin))) { ecarter(r, "pendant_cours"); continue; }
    gardes.push(r);
  }
  // Regroupement : rappels à moins de 10 min du premier du groupe → une seule notification.
  gardes.sort((a, b) => a.quand - b.quand || PRIORITE[a.sorte] - PRIORITE[b.sorte]);
  const groupes: Rappel[][] = [];
  for (const r of gardes) {
    const g = groupes[groupes.length - 1];
    if (g && r.quand - g[0]!.quand <= FENETRE_REGROUPEMENT_MIN * 60_000) g.push(r); else groupes.push([r]);
  }
  const fusion = (g: Rappel[]): Rappel => {
    if (g.length === 1) return g[0]!;
    const p = [...g].sort((a, b) => PRIORITE[a.sorte] - PRIORITE[b.sorte]);
    const tete = p[0]!;
    const cle = `groupe|${g.map((x) => x.cle).sort().join("+")}`;
    return { ...tete, cle, id: idStable(cle), quand: g[0]!.quand, titre: `${tete.titre} (+${g.length - 1})`, corps: p.map((x) => (x === tete ? x.corps : x.titre)).join(" · ") };
  };
  // Budget par jour civil local, par priorité.
  const parJour = new Map<string, Rappel[][]>();
  for (const g of groupes) {
    const j = c.local(g[0]!.quand).date;
    parJour.set(j, [...(parJour.get(j) ?? []), g]);
  }
  const rappels: Rappel[] = [];
  for (const gs of parJour.values()) {
    const tries = [...gs].sort((a, b) => Math.min(...a.map((x) => PRIORITE[x.sorte])) - Math.min(...b.map((x) => PRIORITE[x.sorte])) || a[0]!.quand - b[0]!.quand);
    tries.forEach((g, i) => { if (i < BUDGET_JOUR) rappels.push(fusion(g)); else g.forEach((r) => ecarter(r, "budget")); });
  }
  rappels.sort((a, b) => a.quand - b.quand);
  return { rappels, ecartes };
}

/** Texte générique pour l'écran verrouillé (« Toujours masquer » ou version publique Android). */
export const RAPPEL_MASQUE = { titre: "Grio", corps: "Un rappel" } as const;
