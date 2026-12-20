/**
 * Surlignage → question (P6, J27, ADR 0024). Texte à trous : la phrase autour du surligné,
 * le surligné remplacé par « …… », la réponse après « :: ». Logique pure.
 */
export const TROU_QUESTION = "……";
export const LONGUEUR_PHRASE = 200;

/** Au-delà, le trou mange la phrase : mieux vaut formuler la question soi-même. */
export const PART_MAX_TROU = 0.6;

const FIN = /[.!?;\n]/;

/** Phrase (ou fenêtre de ≈ 200 caractères coupée aux espaces) qui contient `debut..fin`. */
export function phraseAutour(texte: string, debut: number, fin: number, max = LONGUEUR_PHRASE): { de: number; a: number; coupeAvant: boolean; coupeApres: boolean } {
  let de = debut, a = fin;
  while (de > 0 && !FIN.test(texte[de - 1]!)) de--;
  while (a < texte.length && !FIN.test(texte[a]!)) a++;
  if (a < texte.length && /[.!?]/.test(texte[a]!)) a++;
  while (de < debut && /\s/.test(texte[de]!)) de++;
  let coupeAvant = false, coupeApres = false;
  if (a - de > max) {
    const marge = Math.max(0, Math.floor((max - (fin - debut)) / 2));
    let d2 = Math.max(de, debut - marge), a2 = Math.min(a, fin + marge);
    while (d2 > de && d2 < debut && !/\s/.test(texte[d2 - 1]!)) d2++;
    while (a2 < a && a2 > fin && !/\s/.test(texte[a2]!)) a2--;
    coupeAvant = d2 > de; coupeApres = a2 < a;
    de = d2; a = a2;
  }
  return { de, a, coupeAvant, coupeApres };
}

/** Rend un morceau sûr pour une ligne de carte : une ligne, sans « :: », sans « ? » en tête. */
const propre = (t: string) => t.replace(/\s+/g, " ").replace(/::/g, ":").replace(/^[?\\]+\s*/, "").trim();

/**
 * Ligne de carte « ? phrase avec …… :: réponse ». null si rien d'utile, ou si le trou dépasse
 * 60 % de la phrase (l'interface propose alors « Je formule la question »).
 */
export function texteATrous(texte: string, debut: number, fin: number): string | null {
  const reponse = propre(texte.slice(debut, fin));
  if (!reponse) return null;
  const { de, a, coupeAvant, coupeApres } = phraseAutour(texte, debut, fin);
  const avant = texte.slice(de, debut), apres = texte.slice(fin, a);
  if ((fin - debut) / Math.max(1, (avant + apres).trim().length + (fin - debut)) > PART_MAX_TROU) return null;
  const phrase = propre(`${coupeAvant ? "… " : ""}${avant}${TROU_QUESTION}${apres}${coupeApres ? " …" : ""}`);
  return `? ${phrase} :: ${reponse}`;
}

/** Surlignages `==…==` d'un texte Markdown (hors blocs de code). */
export function surlignagesDe(texte: string): string[] {
  const sansCode = texte.replace(/```[\s\S]*?```/g, "");
  return [...sansCode.matchAll(/==([^=\n](?:[^=\n]|=(?!=))*?)==/g)].map((m) => m[1]!.trim()).filter(Boolean);
}
