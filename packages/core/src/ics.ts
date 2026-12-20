/**
 * Lecture d'un calendrier iCalendar (.ics, RFC 5545) : export d'emploi du temps
 * (CESI, Moodle, Google, Outlook). Lecture seule, sans réseau.
 *
 * Pris en charge : lignes repliées, texte échappé, DTSTART/DTEND ou DURATION,
 * heures UTC (« Z »), flottantes ou avec TZID, RRULE quotidienne et hebdomadaire
 * (INTERVAL, COUNT, UNTIL, BYDAY), EXDATE, occurrences modifiées (RECURRENCE-ID),
 * STATUS:CANCELLED. Les événements « journée entière » sont ignorés et comptés.
 *
 * Limite assumée : une heure avec TZID est lue comme l'heure locale de l'appareil
 * (cas d'un emploi du temps dans le fuseau de l'élève).
 */
import type { Espace, Id, IsoDateTime } from "./model.js";
import { ajouterJours, type FonctionDecalage } from "./planning.js";

export interface EvenementIcs {
  uid: string;
  /** Clé stable d'une occurrence (UID + début d'origine) : sert d'identifiant à travers les actualisations. */
  occurrence: string;
  titre: string;
  lieu?: string;
  debut: IsoDateTime;
  fin: IsoDateTime;
}

export interface CalendrierIcs {
  nom?: string;
  evenements: EvenementIcs[];
  /** Événements non importés : journée entière, répétition non prise en charge, illisibles. */
  ignores: number;
}

export interface OptionsIcs {
  decalage: FonctionDecalage;
  /** Plafond d'occurrences par répétition sans fin (défaut 400). */
  maxOccurrences?: number;
}

interface Propriete {
  nom: string;
  params: Record<string, string>;
  valeur: string;
}

interface Mur {
  date: string; // AAAA-MM-JJ
  heure: string; // HH:MM
  utc: boolean;
}

const deux = (n: number) => String(n).padStart(2, "0");

function deplier(texte: string): string[] {
  const lignes: string[] = [];
  for (const brute of texte.replace(/\r\n?/g, "\n").split("\n")) {
    if ((brute.startsWith(" ") || brute.startsWith("\t")) && lignes.length) lignes[lignes.length - 1] += brute.slice(1);
    else if (brute) lignes.push(brute);
  }
  return lignes;
}

function lirePropriete(ligne: string): Propriete {
  let dansGuillemets = false;
  let i = 0;
  for (; i < ligne.length; i++) {
    const c = ligne[i];
    if (c === '"') dansGuillemets = !dansGuillemets;
    else if (c === ":" && !dansGuillemets) break;
  }
  const [nom = "", ...params] = ligne.slice(0, i).split(";");
  const p: Record<string, string> = {};
  for (const x of params) {
    const k = x.indexOf("=");
    if (k > 0) p[x.slice(0, k).toUpperCase()] = x.slice(k + 1).replace(/^"|"$/g, "");
  }
  return { nom: nom.toUpperCase(), params: p, valeur: ligne.slice(i + 1) };
}

const texteIcs = (v: string) => v.replace(/\\n/gi, "\n").replace(/\\([,;\\])/g, "$1").trim();

/** « 20270112T080000Z » → mur ; « 20270112 » (journée entière) → null. */
function lireDate(v: string): Mur | null {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(v.trim());
  if (!m || m[4] === undefined) return null;
  return { date: `${m[1]}-${m[2]}-${m[3]}`, heure: `${m[4]}:${m[5]}`, utc: m[7] === "Z" };
}

const minutesDe = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
const versOffsetMin = (o: string) => (o.startsWith("-") ? -1 : 1) * (Number(o.slice(1, 3)) * 60 + Number(o.slice(4, 6)));

/** Ajoute des minutes à un mur (heure civile), en changeant de jour si besoin. */
function ajouterMinutes(m: Mur, minutes: number): Mur {
  const total = minutesDe(m.heure) + minutes;
  const jours = Math.floor(total / 1440);
  const reste = ((total % 1440) + 1440) % 1440;
  return { date: ajouterJours(m.date, jours), heure: `${deux(Math.floor(reste / 60))}:${deux(reste % 60)}`, utc: m.utc };
}

/** Mur UTC → mur local, en deux passes pour tomber juste autour des changements d'heure. */
function versLocal(m: Mur, decalage: FonctionDecalage): Mur {
  if (!m.utc) return m;
  let local = ajouterMinutes({ ...m, utc: false }, versOffsetMin(decalage(m.date, m.heure)));
  local = ajouterMinutes({ ...m, utc: false }, versOffsetMin(decalage(local.date, local.heure)));
  return local;
}

const iso = (m: Mur, decalage: FonctionDecalage): IsoDateTime => `${m.date}T${m.heure}:00${decalage(m.date, m.heure)}`;

/** « PT1H30M », « P1D » → minutes. */
function lireDuree(v: string): number | null {
  const m = /^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(v.trim());
  if (!m) return null;
  const n = (i: number) => Number(m[i] ?? 0);
  return n(2) * 10080 + n(3) * 1440 + n(4) * 60 + n(5) + Math.floor(n(6) / 60);
}

const JOURS_ICS = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];
/** 0 = lundi. */
function jourSemaine(date: string): number {
  const [a, m, j] = date.split("-").map(Number);
  return (new Date(Date.UTC(a ?? 1970, (m ?? 1) - 1, j ?? 1)).getUTCDay() + 6) % 7;
}

/** Dates de début (en heure locale) d'une répétition ; null si non prise en charge. */
function occurrences(debut: Mur, regle: string, max: number, decalage: FonctionDecalage): Mur[] | null {
  const r = new Map(regle.split(";").map((x) => x.split("=") as [string, string]));
  const freq = r.get("FREQ");
  if (freq !== "WEEKLY" && freq !== "DAILY") return null;
  const pas = Math.max(1, Number(r.get("INTERVAL") ?? 1));
  const compte = r.has("COUNT") ? Number(r.get("COUNT")) : Infinity;
  const finBrute = r.get("UNTIL");
  const fin = finBrute ? lireDate(finBrute.length === 8 ? `${finBrute}T235959` : finBrute) : null;
  const limite = fin ? versLocal(fin, decalage) : null;
  const jours = freq === "WEEKLY"
    ? (r.get("BYDAY")?.split(",").map((j) => JOURS_ICS.indexOf(j.slice(-2))).filter((j) => j >= 0) ?? [jourSemaine(debut.date)])
    : null;
  const res: Mur[] = [];
  const plafond = Math.min(compte, max);
  if (freq === "DAILY") {
    for (let i = 0; res.length < plafond && i < max * pas; i += pas) {
      const d = { ...debut, date: ajouterJours(debut.date, i) };
      if (limite && `${d.date}T${d.heure}` > `${limite.date}T${limite.heure}`) break;
      res.push(d);
    }
    return res;
  }
  const lundi = ajouterJours(debut.date, -jourSemaine(debut.date));
  for (let semaine = 0; res.length < plafond && semaine < max * pas; semaine += pas) {
    for (const j of [...(jours ?? [])].sort((a, b) => a - b)) {
      const d = { ...debut, date: ajouterJours(lundi, semaine * 7 + j) };
      if (d.date < debut.date) continue;
      if (limite && `${d.date}T${d.heure}` > `${limite.date}T${limite.heure}`) return res;
      if (res.length >= plafond) return res;
      res.push(d);
    }
  }
  return res;
}

export function lireIcs(texte: string, options: OptionsIcs): CalendrierIcs {
  const { decalage } = options;
  const max = options.maxOccurrences ?? 400;
  const blocs: Propriete[][] = [];
  let courant: Propriete[] | null = null;
  let nom: string | undefined;
  for (const ligne of deplier(texte)) {
    const p = lirePropriete(ligne);
    if (p.nom === "BEGIN" && p.valeur.toUpperCase() === "VEVENT") courant = [];
    else if (p.nom === "END" && p.valeur.toUpperCase() === "VEVENT") {
      if (courant) blocs.push(courant);
      courant = null;
    } else if (courant) courant.push(p);
    else if (p.nom === "X-WR-CALNAME") nom = texteIcs(p.valeur);
  }

  const evenements: EvenementIcs[] = [];
  const remplaces = new Set<string>(); // « uid|date heure » des occurrences modifiées
  const differees: { uid: string; titre: string; lieu?: string; debut: Mur; duree: number; regle?: string; exclues: Set<string>; rid?: string }[] = [];
  let ignores = 0;

  for (const b of blocs) {
    const get = (n: string) => b.find((p) => p.nom === n);
    const dtstart = get("DTSTART");
    const debutBrut = dtstart ? lireDate(dtstart.valeur) : null;
    if (!debutBrut || get("STATUS")?.valeur.toUpperCase() === "CANCELLED") {
      // Une occurrence annulée remplace quand même l'occurrence d'origine.
      const rid = get("RECURRENCE-ID");
      const ridMur = rid ? lireDate(rid.valeur) : null;
      if (ridMur) remplaces.add(`${get("UID")?.valeur ?? ""}|${(() => { const l = versLocal(ridMur, decalage); return `${l.date} ${l.heure}`; })()}`);
      ignores++;
      continue;
    }
    const debut = versLocal(debutBrut, decalage);
    const dtend = get("DTEND");
    const finMur = dtend ? lireDate(dtend.valeur) : null;
    let duree = finMur
      ? (() => {
          const f = versLocal(finMur, decalage);
          const jours = Math.round((Date.parse(`${f.date}T00:00Z`) - Date.parse(`${debut.date}T00:00Z`)) / 86400000);
          return jours * 1440 + minutesDe(f.heure) - minutesDe(debut.heure);
        })()
      : lireDuree(get("DURATION")?.valeur ?? "") ?? 60;
    if (duree <= 0) duree = 60;
    const uid = get("UID")?.valeur ?? `sans-uid-${evenements.length + differees.length}`;
    const titre = texteIcs(get("SUMMARY")?.valeur ?? "") || "Sans titre";
    const lieuBrut = get("LOCATION")?.valeur;
    const lieu = lieuBrut ? texteIcs(lieuBrut) : undefined;
    const rid = get("RECURRENCE-ID");
    const ridMur = rid ? lireDate(rid.valeur) : null;
    let cleRid: string | undefined;
    if (ridMur) {
      const l = versLocal(ridMur, decalage);
      cleRid = `${l.date} ${l.heure}`;
      remplaces.add(`${uid}|${cleRid}`);
    }
    const exclues = new Set<string>();
    for (const ex of b.filter((p) => p.nom === "EXDATE")) {
      for (const v of ex.valeur.split(",")) {
        const m = lireDate(v);
        if (m) {
          const l = versLocal(m, decalage);
          exclues.add(`${l.date} ${l.heure}`);
        }
      }
    }
    const regle = ridMur ? undefined : get("RRULE")?.valeur;
    differees.push({ uid, titre, ...(lieu ? { lieu } : {}), debut, duree, ...(regle ? { regle } : {}), exclues, ...(cleRid ? { rid: cleRid } : {}) });
  }

  for (const e of differees) {
    const debuts = e.regle ? occurrences(e.debut, e.regle, max, decalage) : [e.debut];
    if (!debuts) {
      ignores++;
      continue;
    }
    for (const d of debuts) {
      const cle = `${d.date} ${d.heure}`;
      if (e.exclues.has(cle)) continue;
      if (e.regle && remplaces.has(`${e.uid}|${cle}`)) continue;
      const fin = ajouterMinutes(d, e.duree);
      // Une occurrence déplacée garde la clé de sa date d'origine : notes et tâches restent rattachées.
      const occurrence = e.rid ? `${e.uid}|${e.rid}` : e.regle ? `${e.uid}|${cle}` : e.uid;
      evenements.push({ uid: e.uid, occurrence, titre: e.titre, ...(e.lieu ? { lieu: e.lieu } : {}), debut: iso(d, decalage), fin: iso(fin, decalage) });
    }
  }
  evenements.sort((a, b) => Date.parse(a.debut) - Date.parse(b.debut));
  return { ...(nom ? { nom } : {}), evenements, ignores };
}

const sansAccent = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/**
 * Propose un espace pour un intitulé de cours (« Prosit aller - Cybersécurité » → Cybersécurité).
 * Un mot de l'intitulé (sans « s » final) doit égaler un mot du nom de l'espace, en être le début
 * (au moins 4 lettres : « maths » → « mathématiques »), ou en partager 80 % en préfixe.
 * « Travaux » ne devient donc pas « Travail ».
 */
export function devinerEspace(titre: string, espaces: Espace[]): Id | undefined {
  const sansS = (m: string) => (m.length > 4 ? m.replace(/s$/, "") : m);
  const mots = sansAccent(titre).split(/[^a-z0-9]+/).filter((m) => m.length >= 3).map(sansS);
  let meilleur: { id: Id; score: number } | undefined;
  for (const e of espaces.filter((x) => !x.archive)) {
    const noms = sansAccent(e.nom).split(/[^a-z0-9]+/).filter((m) => m.length >= 3).map(sansS);
    let score = 0;
    for (const m of mots) {
      for (const n of noms) {
        let p = 0;
        while (p < m.length && p < n.length && m[p] === n[p]) p++;
        if (m === n) score = Math.max(score, 100 + m.length);
        else if ((p === m.length && p >= 4) || (p >= 5 && p >= 0.8 * Math.max(m.length, n.length))) score = Math.max(score, p);
      }
    }
    if (score && (!meilleur || score > meilleur.score)) meilleur = { id: e.id, score };
  }
  return meilleur?.id;
}
