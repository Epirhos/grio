/**
 * Heures locales de l'appareil. Le cœur (`@grio/core`) reste pur : c'est ici,
 * côté app, qu'on connaît le fuseau et qu'on fournit le bon décalage UTC.
 */
import { ajouterJours, lundiDe, type FonctionDecalage, type IsoDateTime } from "@grio/core";

const deux = (n: number) => String(n).padStart(2, "0");

/** Date civile locale « AAAA-MM-JJ ». */
export function dateLocale(d: Date = new Date()): string {
  return `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;
}

/** Décalage UTC (« +01:00 ») de l'appareil à une date et heure locales données. */
export const decalageLocal: FonctionDecalage = (date, heure) => {
  const [a, m, j] = date.split("-").map(Number);
  const [h, mi] = heure.split(":").map(Number);
  const minutes = -new Date(a ?? 1970, (m ?? 1) - 1, j ?? 1, h ?? 0, mi ?? 0).getTimezoneOffset();
  const signe = minutes >= 0 ? "+" : "-";
  const abs = Math.abs(minutes);
  return `${signe}${deux(Math.floor(abs / 60))}:${deux(abs % 60)}`;
};

/** « 2027-01-12 » + « 14:00 » → ISO avec le décalage local. */
export function isoLocal(date: string, heure: string): IsoDateTime {
  return `${date}T${heure}:00${decalageLocal(date, heure)}`;
}

/** Heure locale décimale (14:30 → 14.5). */
export function heureDecimale(iso: IsoDateTime): number {
  const d = new Date(iso);
  return d.getHours() + d.getMinutes() / 60;
}

export function dateLocaleDe(iso: IsoDateTime): string {
  return dateLocale(new Date(iso));
}

export function heureCourte(iso: IsoDateTime): string {
  const d = new Date(iso);
  return `${deux(d.getHours())}:${deux(d.getMinutes())}`;
}

export function dureeMinutes(c: { debut: IsoDateTime; fin: IsoDateTime }): number {
  return Math.round((Date.parse(c.fin) - Date.parse(c.debut)) / 60000);
}

export function lundiCourant(): string {
  return lundiDe(dateLocale());
}

/** Les 7 dates d'une semaine à partir de son lundi. */
export function joursDeLaSemaine(lundi: string): string[] {
  return Array.from({ length: 7 }, (_, i) => ajouterJours(lundi, i));
}

const fmtJour = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const fmtCourt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });
const fmtJourAbrege = new Intl.DateTimeFormat("fr-FR", { weekday: "short", timeZone: "UTC" });

/** Les dates civiles sont formatées en UTC pour ne jamais glisser d'un jour. */
const civile = (date: string) => new Date(`${date}T00:00:00Z`);

export const jourLong = (date: string) => {
  const s = fmtJour.format(civile(date));
  return s.charAt(0).toUpperCase() + s.slice(1);
};
export const jourCourt = (date: string) => fmtCourt.format(civile(date));
export const jourAbrege = (date: string) => fmtJourAbrege.format(civile(date)).replace(".", "");
export const numeroDuJour = (date: string) => civile(date).getUTCDate();
