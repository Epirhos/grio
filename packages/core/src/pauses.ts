/**
 * Sites en pause pendant un focus (S4, J33, ADR 0030) : liste personnelle, seulement dans Sources, contournable.
 * Logique pure : normalisation des domaines et correspondance (sous-domaines inclus).
 */
export const SUGGESTIONS_PAUSE: readonly string[] = ["youtube.com", "tiktok.com", "instagram.com", "netflix.com", "twitch.tv", "x.com", "reddit.com", "facebook.com", "snapchat.com"];
export const PAUSE_MAX = 50;

/** « https://www.YouTube.com/watch?v=… » → « youtube.com » ; null si ce n'est pas un nom de domaine. */
export function domaineDe(saisie: string): string | null {
  let s = saisie.trim().toLowerCase();
  if (!s) return null;
  if (!/^[a-z][a-z0-9+.-]*:\/\//.test(s)) s = `https://${s}`;
  let hote: string;
  try { hote = new URL(s).hostname; } catch { return null; }
  hote = hote.replace(/^www\d?\./, "").replace(/\.$/, "");
  if (hote.length > 253 || !/^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,62}$/.test(hote)) return null;
  return hote;
}

/** Liste propre : domaines valides, sans doublon, bornée. */
export function listePause(saisies: readonly string[]): string[] {
  const vus = new Set<string>();
  for (const s of saisies) { const d = domaineDe(s); if (d) vus.add(d); if (vus.size >= PAUSE_MAX) break; }
  return [...vus];
}

/** Domaine de la liste qui couvre cette adresse (sous-domaines inclus), sinon null. */
export function enPause(url: string, liste: readonly string[]): string | null {
  let hote: string;
  try { const u = new URL(url); if (u.protocol !== "http:" && u.protocol !== "https:") return null; hote = u.hostname.toLowerCase().replace(/\.$/, ""); } catch { return null; }
  for (const d of liste) if (hote === d || hote.endsWith(`.${d}`)) return d;
  return null;
}
