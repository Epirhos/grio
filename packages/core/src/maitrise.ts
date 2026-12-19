export type NiveauMaitrise = "acquis" | "fragile" | "neuf";

/** Seuils de la carte de maîtrise (docs/03-architecture/modele-donnees.md). */
export const SEUIL_ACQUIS = 0.8;
export const SEUIL_FRAGILE = 0.5;

export function niveauMaitrise(retention: number | undefined): NiveauMaitrise {
  if (retention === undefined || retention < SEUIL_FRAGILE) return "neuf";
  if (retention < SEUIL_ACQUIS) return "fragile";
  return "acquis";
}
