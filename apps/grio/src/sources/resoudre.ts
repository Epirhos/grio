/** Ce que l'élève tape (adresse, mot-clé, recherche) → page à ouvrir. */
import { adresseWeb, motCle, recherche, type Moteur } from "@grio/core";
import { moteurChoisi } from "./etat";

export type Resolution = { url: string; libelle: string } | { moteurAChoisir: true };

export function resoudre(q: string, moteur: Moteur | null = moteurChoisi()): Resolution | null {
  const t = q.trim();
  if (!t) return null;
  const a = adresseWeb(t);
  if (a) return { url: a, libelle: `Ouvrir ${new URL(a).hostname}` };
  const k = motCle(t);
  if (k) return { url: k.url, libelle: `${k.nom} : ${t.slice(t.indexOf(" ") + 1)}` };
  if (!moteur) return { moteurAChoisir: true };
  return { url: recherche(t, moteur), libelle: `Chercher sur le web : ${t}` };
}
