/**
 * Horloge logique hybride (HLC) : un horodatage par modification, comparable entre appareils
 * même si leurs horloges sont décalées (ADR 0009). Forme : « mmmmmmmmm-cccc-appareil »,
 * triable comme une chaîne (millisecondes en base 36 sur 9 caractères, compteur sur 4).
 */
export interface Horloge { ms: number; compteur: number; appareil: string }

const lire = (h: string) => {
  const [ms, c] = h.split("-");
  return { ms: parseInt(ms ?? "0", 36), compteur: parseInt(c ?? "0", 36) };
};

export const formater = (h: Horloge) =>
  `${h.ms.toString(36).padStart(9, "0")}-${h.compteur.toString(36).padStart(4, "0")}-${h.appareil}`;

/** Horodatage suivant pour une modification locale. */
export function tic(h: Horloge, maintenant: number): Horloge {
  return maintenant > h.ms ? { ...h, ms: maintenant, compteur: 0 } : { ...h, compteur: h.compteur + 1 };
}

/** Avancer l'horloge après avoir reçu des horodatages d'un autre appareil. */
export function recevoir(h: Horloge, distant: string | undefined, maintenant: number): Horloge {
  if (!distant) return h;
  const d = lire(distant);
  const ms = Math.max(h.ms, d.ms, maintenant);
  const compteur = ms === h.ms && ms === d.ms ? Math.max(h.compteur, d.compteur) + 1 : ms === h.ms ? h.compteur + 1 : ms === d.ms ? d.compteur + 1 : 0;
  return { ...h, ms, compteur };
}

export const horlogeNeuve = (appareil: string): Horloge => ({ ms: 0, compteur: 0, appareil });
