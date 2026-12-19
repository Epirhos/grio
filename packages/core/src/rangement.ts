/**
 * Où ranger une note ? Grio ne devine qu'à coup sûr, et propose sinon.
 *
 * - `certain` : un seul espace a un créneau en cours MAINTENANT (ou l'élève part de
 *   la page d'un espace, géré par l'interface). Seul cas de rangement automatique.
 * - `ordre` : tous les espaces actifs, les plus probables d'abord, pour la rangée
 *   « Ranger dans » : 1 toucher suffit, même pour un cours qui n'a pas lieu maintenant.
 */
import type { Creneau, Espace, Id, IsoDateTime } from "./model.js";

export interface SuggestionRangement {
  certain?: Id;
  ordre: Id[];
}

export function suggererRangement(
  espaces: readonly Espace[],
  creneaux: readonly Pick<Creneau, "debut" | "fin" | "espaceId">[],
  notes: readonly { espaceId?: Id; modifieLe: IsoDateTime }[],
  maintenant: Date,
): SuggestionRangement {
  const t = maintenant.getTime();
  const actifs = espaces.filter((e) => !e.archive);
  const ids = new Set(actifs.map((e) => e.id));
  const score = new Map<Id, number>(actifs.map((e) => [e.id, 0]));
  const ajouter = (id: Id | undefined, s: number) => {
    if (id && ids.has(id)) score.set(id, Math.max(score.get(id) ?? 0, s));
  };

  const enCours = new Set<Id>();
  for (const c of creneaux) {
    const d = Date.parse(c.debut);
    const f = Date.parse(c.fin);
    if (!c.espaceId || !ids.has(c.espaceId)) continue;
    if (d <= t && t < f) enCours.add(c.espaceId);
    else if (d > t && d - t <= 12 * 3600_000) ajouter(c.espaceId, 80 - (d - t) / 3600_000); // prochain cours
    else if (f <= t && t - f <= 6 * 3600_000) ajouter(c.espaceId, 70 - (t - f) / 3600_000); // vient de finir
  }
  for (const id of enCours) ajouter(id, 100);

  // Usage récent : la note la plus récemment modifiée de chaque espace (7 derniers jours).
  for (const n of notes) {
    const age = t - Date.parse(n.modifieLe);
    if (age >= 0 && age <= 7 * 86400_000) ajouter(n.espaceId, 50 - age / 86400_000);
  }

  const rang = new Map(actifs.map((e, i) => [e.id, i]));
  const ordre = [...ids].sort((a, b) => (score.get(b) ?? 0) - (score.get(a) ?? 0) || (rang.get(a) ?? 0) - (rang.get(b) ?? 0));
  const res: SuggestionRangement = { ordre };
  if (enCours.size === 1) res.certain = [...enCours][0] as Id;
  return res;
}
