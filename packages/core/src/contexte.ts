import type { Creneau } from "./model.js";

/** Tolérance autour d'un cours pour la capture contextuelle (minutes). */
export const TOLERANCE_CAPTURE_MIN = 15;

/**
 * Capture contextuelle : renvoie le créneau de cours en cours (± tolérance),
 * ou `undefined` si la note doit aller dans « À trier ».
 */
export function coursEnCours(
  creneaux: readonly Creneau[],
  maintenant: Date = new Date(),
  toleranceMin: number = TOLERANCE_CAPTURE_MIN,
): Creneau | undefined {
  const t = maintenant.getTime();
  const marge = toleranceMin * 60_000;
  return creneaux.find(
    (c) =>
      c.type === "cours" &&
      Date.parse(c.debut) - marge <= t &&
      t <= Date.parse(c.fin) + marge,
  );
}
