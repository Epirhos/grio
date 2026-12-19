/**
 * Planificateur honnête : place le travail d'une tâche dans le temps libre
 * avant son échéance. Il **propose**, l'élève valide.
 *
 * Règles :
 * - jamais par-dessus un créneau existant (cours, activité protégée ou non) ;
 * - au plus une séance par jour pour une même tâche (espacer aide à retenir
 *   et évite la séance marathon de la veille) ;
 * - séances de 30 à 90 min, entre 8:00 et 21:00 par défaut ;
 * - si le temps libre ne suffit pas, il le dit (`manque`) au lieu de tasser.
 */
import type { Creneau, HeureLocale, Id, IsoDateTime, Tache } from "./model.js";
import { ajouterJours, chevauchent, type FonctionDecalage } from "./planning.js";

export interface OptionsPlacement {
  /** Instant présent, en heure locale murale. */
  maintenant: { date: string; heure: HeureLocale };
  decalage: FonctionDecalage;
  nouvelId: () => Id;
  /** Heures de début et de fin de journée de travail (défaut 8 et 21). */
  debutJournee?: number;
  finJournee?: number;
  /** Séance la plus longue et la plus courte, en minutes (défaut 90 et 30). */
  seanceMax?: number;
  seanceMin?: number;
  /** Durée retenue si la tâche n'a pas d'estimation (défaut 60). */
  dureeParDefaut?: number;
  /**
   * Journée de travail par jour de la semaine (0 = dimanche), en minutes depuis minuit ;
   * `null` = jour sans travail. Prioritaire sur debutJournee/finJournee.
   */
  journees?: ReadonlyArray<{ debut: number; fin: number } | null>;
  /** Pause (ex. midi), en minutes depuis minuit : jamais de séance dedans. */
  pause?: { debut: number; fin: number };
  /** Pas de séance avant cet instant (fin estimée des tâches dont celle-ci dépend). */
  pasAvant?: { date: string; heure: HeureLocale };
}

/** Préférences de journée par défaut : 8 h – 21 h tous les jours, pause 12 h – 13 h 30. */
export const JOURNEES_PAR_DEFAUT: ReadonlyArray<{ debut: number; fin: number } | null> = Array.from({ length: 7 }, () => ({ debut: 8 * 60, fin: 21 * 60 }));

const PAS = 30;
const deux = (n: number) => String(n).padStart(2, "0");
const versHeure = (min: number): HeureLocale => `${deux(Math.floor(min / 60))}:${deux(min % 60)}`;
const versMinutes = (h: HeureLocale) => {
  const [a, b] = h.split(":").map(Number);
  return (a ?? 0) * 60 + (b ?? 0);
};

/** Date et heure locales murales lues dans un ISO (« 2027-01-14T18:00:00+01:00 »). */
function murale(iso: IsoDateTime): { date: string; heure: HeureLocale } {
  return { date: iso.slice(0, 10), heure: iso.slice(11, 16) };
}

export function placerTache(
  tache: Pick<Tache, "id" | "titre" | "echeance" | "dureeEstimee" | "espaceId">,
  existants: readonly Creneau[],
  o: OptionsPlacement,
): { propositions: Creneau[]; manque: number } {
  const debutJ = (o.debutJournee ?? 8) * 60;
  const finJ = (o.finJournee ?? 21) * 60;
  const max = o.seanceMax ?? 90;
  const min = o.seanceMin ?? 30;
  let reste = tache.dureeEstimee ?? o.dureeParDefaut ?? 60;

  // Sans échéance : on cherche sur les 7 prochains jours.
  const limite = tache.echeance ? murale(tache.echeance) : { date: ajouterJours(o.maintenant.date, 6), heure: versHeure(finJ) };
  const iso = (date: string, m: number): IsoDateTime => {
    const h = versHeure(m);
    return `${date}T${h}:00${o.decalage(date, h)}`;
  };

  const propositions: Creneau[] = [];
  const premier = o.pasAvant && o.pasAvant.date > o.maintenant.date ? o.pasAvant.date : o.maintenant.date;
  for (let date = premier; date <= limite.date && reste > 0; date = ajouterJours(date, 1)) {
    const jour = o.journees ? o.journees[new Date(`${date}T00:00:00Z`).getUTCDay()] : { debut: debutJ, fin: finJ };
    if (!jour) continue; // jour sans travail
    let depart = jour.debut;
    if (date === o.maintenant.date) depart = Math.max(depart, Math.ceil(versMinutes(o.maintenant.heure) / PAS) * PAS);
    if (o.pasAvant && date === o.pasAvant.date) depart = Math.max(depart, Math.ceil(versMinutes(o.pasAvant.heure) / PAS) * PAS);
    const arret = date === limite.date ? Math.min(jour.fin, versMinutes(limite.heure)) : jour.fin;
    const enPause = (m: number) => !!o.pause && m < o.pause.fin && m + PAS > o.pause.debut;

    for (let t = depart; t + Math.min(min, reste) <= arret; t += PAS) {
      // Allonger la séance tant que c'est libre, jusqu'à `max` ou au reste à faire.
      let longueur = 0;
      const voulu = Math.min(max, reste);
      while (longueur < voulu && t + longueur + PAS <= arret) {
        const bloc = { debut: iso(date, t + longueur), fin: iso(date, t + longueur + PAS) };
        if (enPause(t + longueur) || existants.some((c) => chevauchent(c, bloc))) break;
        longueur += PAS;
      }
      longueur = Math.min(longueur, voulu);
      if (longueur >= Math.min(min, reste)) {
        const c: Creneau = {
          id: o.nouvelId(), titre: tache.titre, type: "travail", sourceId: "planificateur",
          debut: iso(date, t), fin: iso(date, t + longueur), tacheId: tache.id,
          ...(tache.espaceId ? { espaceId: tache.espaceId } : {}),
        };
        propositions.push(c);
        reste -= longueur;
        break; // une séance par jour
      }
    }
  }
  return { propositions, manque: Math.max(0, reste) };
}
