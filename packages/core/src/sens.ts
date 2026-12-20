/**
 * Recherche par le sens (J40, ADR 0037) : logique pure. Le calcul des vecteurs est fait sur l'appareil (Rust) ;
 * ici, le découpage des notes, la similarité et la fusion avec la recherche par mots.
 */
import { sansEncre } from "./encre.js";
import { fusionRRF } from "./budget.js";

/** Environ 300 tokens par passage : assez pour une idée, sous la limite de 512 du modèle. */
const TAILLE = 1000;
/** Au-delà, une note très longue n'est indexée que sur ses premiers passages (coût borné). */
export const PASSAGES_MAX = 40;
/**
 * Plancher calibré sur 30 recherches en français (Model2Vec int8) : 95 % des paires sans rapport sont en dessous.
 * Les scores se chevauchent : c'est surtout le rang qui compte, d'où peu de résultats « par le sens ».
 */
export const SEUIL_SENS = 0.22;
/** Au plus 5 notes trouvées seulement par le sens : assez pour surprendre utilement, pas assez pour noyer. */
export const SENS_MAX = 5;

export interface PassageSens { noteId: string; rang: number; texte: string }

/** Passages d'une note, préfixés pour e5 (« passage: »), sans syntaxe ni encre. */
export function passagesSens(note: { id: string; titre?: string; texte: string }): PassageSens[] {
  const plat = sansEncre(note.texte)
    .replace(/^---\n[\s\S]*?\n---\n?/, "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[\[([^\]|]*)(?:\|([^\]]*))?\]\]/g, (_t, a: string, b?: string) => b ?? a)
    .replace(/[#>*_`~|]+/g, " ")
    .replace(/[ \t]+/g, " ");
  const res: PassageSens[] = [];
  let courant = note.titre ? `${note.titre}. ` : "";
  for (const para of plat.split(/\n{2,}|\n(?=\S)/)) {
    const p = para.trim();
    if (!p) continue;
    if (courant.length + p.length > TAILLE && courant.trim()) { res.push({ noteId: note.id, rang: res.length, texte: courant.trim() }); courant = ""; }
    courant += (courant ? " " : "") + p.slice(0, TAILLE);
    if (res.length >= PASSAGES_MAX) break;
  }
  if (courant.trim() && res.length < PASSAGES_MAX) res.push({ noteId: note.id, rang: res.length, texte: courant.trim() });
  for (const r of res) r.texte = r.texte.replace(/\s+/g, " ");
  return res;
}

export const pourRequete = (q: string) => `query: ${q.trim()}`;
export const pourPassage = (t: string) => `passage: ${t}`;

/** Vecteurs déjà normalisés (L2) : le cosinus est un simple produit scalaire. */
export function cosinus(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i]! * b[i]!;
  return s;
}

export interface TrouveSens { noteId: string; score: number; passage: string }

/** Meilleur passage par note, au-dessus du seuil, du plus proche au moins proche. */
export function plusProches(requete: ArrayLike<number>, index: readonly { passage: PassageSens; vecteur: ArrayLike<number> }[], limite = SENS_MAX): TrouveSens[] {
  const parNote = new Map<string, TrouveSens>();
  for (const { passage, vecteur } of index) {
    const score = cosinus(requete, vecteur);
    if (score < SEUIL_SENS) continue;
    const d = parNote.get(passage.noteId);
    if (!d || score > d.score) parNote.set(passage.noteId, { noteId: passage.noteId, score, passage: passage.texte });
  }
  return [...parNote.values()].sort((a, b) => b.score - a.score).slice(0, limite);
}

/** Mots d'abord, sens ensuite, fusionnés : chaque id dit s'il vient seulement du sens. */
export function fusionnerRecherche(parMots: readonly string[], parSens: readonly string[]): { id: string; seulementSens: boolean }[] {
  const mots = new Set(parMots);
  return fusionRRF([parMots, parSens]).map((id) => ({ id, seulementSens: !mots.has(id) }));
}
