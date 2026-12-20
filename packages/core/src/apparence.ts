/**
 * Identité et personnalisation (J14) : encres, teintes, ambiances et trame. Pur, testable.
 * Règle : on personnalise la surface, jamais la structure (docs/02-design/personnalisation.md).
 */

/* ---------- Contraste (WCAG 2.x) ---------- */
const lin = (c: number) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
export function luminance(hex: string): number {
  const n = parseInt(hex.replace("#", ""), 16);
  return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
}
export function contraste(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p) as [number, number];
  return (x + 0.05) / (y + 0.05);
}

/* ---------- Encres (accent) ---------- */
export interface Variante { accent: string; surAccent: string }
export interface Encre { id: string; nom: string; clair: Variante; sombre: Variante }

export const ENCRES: Encre[] = [
  { id: "bleu", nom: "Bleu encre", clair: { accent: "#2f5bd3", surAccent: "#ffffff" }, sombre: { accent: "#6e93f2", surAccent: "#0f1a33" } },
  { id: "indigo", nom: "Indigo", clair: { accent: "#4b44c4", surAccent: "#ffffff" }, sombre: { accent: "#9d97f6", surAccent: "#17143a" } },
  { id: "sarcelle", nom: "Sarcelle", clair: { accent: "#0e716a", surAccent: "#ffffff" }, sombre: { accent: "#3fc2b3", surAccent: "#062a26" } },
  { id: "sapin", nom: "Vert sapin", clair: { accent: "#2c6a3d", surAccent: "#ffffff" }, sombre: { accent: "#6cc58a", surAccent: "#0c2614" } },
  { id: "ocre", nom: "Ocre", clair: { accent: "#8a5800", surAccent: "#ffffff" }, sombre: { accent: "#e2aa4c", surAccent: "#2b1c00" } },
  { id: "prune", nom: "Prune", clair: { accent: "#7a3d92", surAccent: "#ffffff" }, sombre: { accent: "#c99be0", surAccent: "#24102e" } },
  { id: "olive", nom: "Olive", clair: { accent: "#56631a", surAccent: "#ffffff" }, sombre: { accent: "#b5c45e", surAccent: "#1c2106" } },
  { id: "graphite", nom: "Graphite", clair: { accent: "#3f4651", surAccent: "#ffffff" }, sombre: { accent: "#b6bcc6", surAccent: "#16181c" } },
];

/* ---------- Teintes des surfaces ---------- */
export interface Surfaces { bg: string; surface: string; eleve: string; separateur: string }
export interface Teinte { id: "neutre" | "chaude" | "froide"; nom: string; clair: Surfaces; sombre: Surfaces }

export const TEINTES: Teinte[] = [
  { id: "neutre", nom: "Neutre", clair: { bg: "#ffffff", surface: "#f7f7f5", eleve: "#ffffff", separateur: "#eaeae7" }, sombre: { bg: "#161616", surface: "#1c1c1c", eleve: "#242424", separateur: "#2a2a2a" } },
  { id: "chaude", nom: "Chaude", clair: { bg: "#fffdf9", surface: "#f8f5ee", eleve: "#fffdf9", separateur: "#ece7dc" }, sombre: { bg: "#181614", surface: "#1e1b18", eleve: "#272320", separateur: "#2e2a25" } },
  { id: "froide", nom: "Froide", clair: { bg: "#fcfdff", surface: "#f4f6f9", eleve: "#fcfdff", separateur: "#e4e8ee" }, sombre: { bg: "#141618", surface: "#1a1d20", eleve: "#22262a", separateur: "#2a2e33" } },
];

export const TEXTE = { clair: "#1b1b1a", sombre: "#ececea" };

/** Teinte (0–360°) d'une couleur : une encre ne doit jamais ressembler au rouge (« jamais de rouge »). */
export function teinteDegres(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  if (!d) return 0;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}
export const procheDuRouge = (hex: string) => { const h = teinteDegres(hex); return h <= 25 || h >= 335; };

export type ThemeChoisi = "clair" | "sombre" | "auto";
export type PoliceNotes = "inter" | "literata" | "lexend";
export const PAPIERS_DEFAUT = ["blanc", "ligne", "quadrille", "pointille", "seyes"] as const;

/**
 * Identité de l'élève (ADR 0012) : transférée entre appareils avec l'archive .grio ;
 * en cas de conflit, la modification la plus récente l'emporte.
 */
export interface Identite { encre: string; police: PoliceNotes; papier: (typeof PAPIERS_DEFAUT)[number]; graine: number; modifieLe: string }
/** Affichage : propre à chaque appareil (écran, éclairage), jamais transféré. */
export interface Affichage { theme: ThemeChoisi; teinte: Teinte["id"] }

export const IDENTITE_PAR_DEFAUT: Identite = { encre: "bleu", police: "inter", papier: "ligne", graine: 11, modifieLe: "1970-01-01T00:00:00.000Z" };
export const AFFICHAGE_PAR_DEFAUT: Affichage = { theme: "auto", teinte: "neutre" };

/** Ambiances prêtes : un choix en une touche, affiné ensuite. */
export const AMBIANCES: Array<{ id: string; nom: string; encre: string; graine: number; affichage: Affichage }> = [
  { id: "cahier", nom: "Cahier", encre: "bleu", graine: 11, affichage: { theme: "auto", teinte: "neutre" } },
  { id: "atelier", nom: "Atelier", encre: "ocre", graine: 23, affichage: { theme: "clair", teinte: "chaude" } },
  { id: "foret", nom: "Forêt", encre: "sapin", graine: 37, affichage: { theme: "auto", teinte: "chaude" } },
  { id: "lagon", nom: "Lagon", encre: "sarcelle", graine: 41, affichage: { theme: "clair", teinte: "froide" } },
  { id: "nuit", nom: "Nuit", encre: "indigo", graine: 53, affichage: { theme: "sombre", teinte: "froide" } },
  { id: "prune", nom: "Prune", encre: "prune", graine: 67, affichage: { theme: "auto", teinte: "neutre" } },
];

export const encreDe = (id: string) => ENCRES.find((e) => e.id === id) ?? ENCRES[0]!;
export const teinteDe = (id: string) => TEINTES.find((t) => t.id === id) ?? TEINTES[0]!;

const objet = (x: unknown): Record<string, unknown> => (x && typeof x === "object" ? (x as Record<string, unknown>) : {});

/** Lecture tolérante : toute valeur inconnue revient au défaut (fichier abîmé ou archive importée). */
export function identiteValide(x: unknown): Identite {
  const a = objet(x);
  const graine = Number(a.graine); // bornée : une archive importée ne peut rien injecter
  const date = typeof a.modifieLe === "string" && !Number.isNaN(Date.parse(a.modifieLe)) ? new Date(a.modifieLe).toISOString() : IDENTITE_PAR_DEFAUT.modifieLe;
  return {
    encre: ENCRES.some((e) => e.id === a.encre) ? (a.encre as string) : IDENTITE_PAR_DEFAUT.encre,
    police: (["inter", "literata", "lexend"] as const).includes(a.police as PoliceNotes) ? (a.police as PoliceNotes) : IDENTITE_PAR_DEFAUT.police,
    papier: PAPIERS_DEFAUT.includes(a.papier as Identite["papier"]) ? (a.papier as Identite["papier"]) : IDENTITE_PAR_DEFAUT.papier,
    graine: Number.isInteger(graine) && graine > 0 && graine < 2 ** 31 ? graine : IDENTITE_PAR_DEFAUT.graine,
    modifieLe: date,
  };
}
export function affichageValide(x: unknown): Affichage {
  const a = objet(x);
  return {
    theme: (["clair", "sombre", "auto"] as const).includes(a.theme as ThemeChoisi) ? (a.theme as ThemeChoisi) : AFFICHAGE_PAR_DEFAUT.theme,
    teinte: TEINTES.some((t) => t.id === a.teinte) ? (a.teinte as Teinte["id"]) : AFFICHAGE_PAR_DEFAUT.teinte,
  };
}
/** Fusion de l'identité : la plus récente l'emporte (égalité : la locale). */
export const fusionnerIdentite = (local: Identite | undefined, distant: Identite | undefined): Identite | undefined =>
  !distant ? local : !local ? distant : distant.modifieLe > local.modifieLe ? distant : local;

/* ---------- La trame : un sergé unique, déterministe ---------- */

/** Générateur pseudo-aléatoire reproductible (mulberry32). */
export function alea(graine: number): () => number {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Trame {
  /** Côté du motif en cellules (il se répète sans couture). */
  taille: number;
  /** Indice de couleur (0..2) de chaque cellule, ligne par ligne. */
  cellules: number[];
}

/**
 * Sergé : chaque cellule montre le fil de chaîne (vertical) ou de trame (horizontal) selon
 * une diagonale régulière ; les fils sont rayés de 2 ou 3 couleurs selon une séquence tirée
 * de la graine. Toutes les trames partagent cette grammaire, chacune est unique.
 */
export function tisser(graine: number): Trame {
  const r = alea(graine);
  const pas = r() < 0.5 ? 3 : 4; // sergé 2/1 ou 2/2
  const nbCouleurs = r() < 0.6 ? 2 : 3;
  // Séquence de rayures : des longueurs de 1 à 4 fils, couleurs alternées.
  const rayures = (): number[] => {
    const seq: number[] = [];
    let c = 0;
    while (seq.length < 12) { const l = 1 + Math.floor(r() * 4); for (let k = 0; k < l && seq.length < 12; k++) seq.push(c); c = (c + 1) % nbCouleurs; }
    return seq;
  };
  const chaine = rayures(), trame = rayures();
  const taille = 12 * pas; // multiple commun : répétition sans couture
  const cellules: number[] = [];
  for (let y = 0; y < taille; y++) for (let x = 0; x < taille; x++) {
    const dessus = (x + y) % pas < Math.ceil(pas / 2); // diagonale du sergé
    cellules.push(dessus ? chaine[x % 12]! : trame[y % 12]!);
  }
  return { taille, cellules };
}

/** Couleurs de la trame : l'encre, sa version adoucie vers le fond, et la surface. */
export function couleursTrame(encre: Encre, sombre: boolean, teinte: Teinte): [string, string, string] {
  const a = sombre ? encre.sombre.accent : encre.clair.accent;
  const fond = sombre ? teinte.sombre.surface : teinte.clair.surface;
  return [melanger(a, fond, 0.15), melanger(a, fond, 0.6), melanger(a, fond, 0.88)];
}

export function melanger(a: string, b: string, t: number): string {
  const p = (h: string) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const [x, y] = [p(a), p(b)];
  return "#" + x.map((v, i) => Math.round(v + (y[i]! - v) * t).toString(16).padStart(2, "0")).join("");
}
