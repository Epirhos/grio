/**
 * Saisie vocale (J45, ADR 0042) : la voix ne fait que transcrire. Le texte dicté reste un brouillon
 * que l'élève relit ; il n'est jamais enregistré ni envoyé tout seul, et aucun audio n'est gardé.
 * Ici : le choix du moteur (rien ne quitte l'appareil sans accord explicite), la ponctuation dite
 * à voix haute, l'assainissement et l'insertion au curseur.
 */

export type Plateforme = "windows" | "macos" | "linux" | "android" | "ios" | "web";
/** « appareil » : reconnaissance du téléphone, hors ligne. « en-ligne » : service du navigateur (opt-in).
 *  « clavier » : dictée du système (Grio n'envoie rien, il explique le geste). */
export type MoteurVoix = "appareil" | "en-ligne" | "clavier";

export interface Disponibilites { appareil: boolean; enLigne: boolean }

export const SILENCE_MAX_MS = 8000;
export const DICTEE_MAX = 2000;

/** Moteur retenu : sur l'appareil d'abord, en ligne seulement avec l'accord de l'élève, sinon le clavier. */
export function choisirMoteur(d: Disponibilites, accordEnLigne: boolean): MoteurVoix {
  if (d.appareil) return "appareil";
  if (d.enLigne && accordEnLigne) return "en-ligne";
  return "clavier";
}

/** Le geste de dictée du système, quand Grio ne transcrit pas lui-même. */
export function aideClavier(p: Plateforme): { touches?: string; texte: string } {
  switch (p) {
    case "windows": return { touches: "Windows + H", texte: "Appuie sur Windows + H, puis parle : Windows écrit dans le champ." };
    case "macos": return { touches: "Fn Fn", texte: "Appuie deux fois sur Fn (ou la touche micro), puis parle : macOS écrit dans le champ." };
    case "android": case "ios": return { texte: "Touche le micro de ton clavier, puis parle." };
    case "linux": return { texte: "Ton système n'a pas de dictée intégrée. Tu peux écrire, ou dicter depuis ton téléphone." };
    default: return { texte: "Utilise la dictée de ton système ou du clavier, puis parle." };
  }
}

export function plateformeDe(userAgent: string): Plateforme {
  const ua = userAgent.toLowerCase();
  if (ua.includes("android")) return "android";
  if (/iphone|ipad|ipod/.test(ua)) return "ios";
  if (ua.includes("windows")) return "windows";
  if (ua.includes("mac os") || ua.includes("macintosh")) return "macos";
  if (ua.includes("linux")) return "linux";
  return "web";
}

/** Ponctuation dite à voix haute (expressions entières seulement : « point » seul reste un mot). */
/** Bornes de mot Unicode (\b ignore les lettres accentuées comme « à »). */
const dit = (motif: string) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${motif})(?![\\p{L}\\p{N}])`, "giu");
const DITS: Array<[RegExp, string]> = [
  [dit("point à la ligne"), ".⏎"],
  [dit("(à la ligne|nouvelle ligne|retour à la ligne)"), "⏎"],
  [dit("point d'interrogation"), "?"],
  [dit("point d'exclamation"), "!"],
  [dit("points de suspension"), "…"],
  [dit("point[- ]virgule"), ";"],
  [dit("deux[- ]points"), ":"],
  [dit("point final"), "."],
  [dit("virgule"), ","],
  [dit("(ouvre|ouvrir|ouvrez) les guillemets"), "«"],
  [dit("(ferme|fermer|fermez) les guillemets"), "»"],
  [dit("(ouvre|ouvrir|ouvrez) la parenthèse"), "("],
  [dit("(ferme|fermer|fermez) la parenthèse"), ")"],
];

/**
 * Texte dicté → texte propre : caractères de contrôle retirés, ponctuation dite appliquée,
 * espaces à la française (avant ? ! : ; et à l'intérieur des guillemets), majuscule en début de phrase.
 * `multiligne` : « à la ligne » crée une ligne (note) ; sinon c'est une espace (capture d'une ligne).
 */
export function nettoyerDictee(brut: string, opts: { multiligne?: boolean; debutPhrase?: boolean } = {}): string {
  let t = brut.normalize("NFC").replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, " ");
  for (const [re, s] of DITS) t = t.replace(re, ` ${s} `);
  t = t
    .replace(/[ \t]+/g, " ")
    .replace(/ ([,.…)])/g, "$1")
    .replace(/\( /g, "(")
    .replace(/ ?([?!:;]) ?/g, " $1 ")
    .replace(/« ?/g, "« ").replace(/ ?»/g, " »")
    .replace(/ ?⏎ ?/g, opts.multiligne ? "\n" : " ")
    .replace(/[ \t]+/g, " ")
    .replace(/ +\n/g, "\n").replace(/\n +/g, "\n")
    .replace(/ ([,.…])/g, "$1")
    .trim();
  // Majuscule au début (si on commence une phrase) et après . ? ! ou une nouvelle ligne.
  const maj = (s: string) => s.replace(/^(\p{Ll})/u, (c) => c.toUpperCase());
  if (opts.debutPhrase !== false) t = maj(t);
  t = t.replace(/([.?!…]\s+|\n)(\p{Ll})/gu, (_, a: string, c: string) => a + c.toUpperCase());
  return t.slice(0, DICTEE_MAX);
}

/** Ce qui précède le curseur commence-t-il une phrase ? (champ vide, ou après . ? ! ou une ligne) */
export function debutDePhrase(avant: string): boolean {
  return !avant.trim() || /[.?!…:]\s*$|\n\s*$/.test(avant);
}

/** Insère un morceau dicté au curseur, avec l'espace qu'il faut de chaque côté. */
export function insererDictee(texte: string, curseur: number, ajout: string, max = DICTEE_MAX): { texte: string; curseur: number } {
  const c = Math.max(0, Math.min(curseur, texte.length));
  const avant = texte.slice(0, c), apres = texte.slice(c);
  if (!ajout) return { texte, curseur: c };
  const espaceAvant = avant && !/[\s(«]$/.test(avant) && !/^[,.…)]/.test(ajout) ? " " : "";
  const espaceApres = apres && !/^[\s,.…)»]/.test(apres) ? " " : "";
  const morceau = (espaceAvant + ajout + espaceApres).slice(0, Math.max(0, max - texte.length));
  return { texte: avant + morceau + apres, curseur: avant.length + morceau.length - (morceau.endsWith(espaceApres) ? espaceApres.length : 0) };
}
