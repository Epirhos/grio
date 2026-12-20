/**
 * Encre (J13, ADR 0011) : géométrie pure des traits, sans interface.
 * Coordonnées en unités logiques : 1 000 = largeur du bloc, quel que soit l'écran.
 */

export type Outil = "stylo" | "surligneur";
export interface PointEncre { x: number; y: number; /** pression 0..1 */ p: number }
export interface Trait { id: string; outil: Outil; couleur: string; /** épaisseur de base, unités logiques */ e: number; points: PointEncre[] }
export type Papier = "blanc" | "ligne" | "quadrille" | "pointille" | "seyes";

export const LARGEUR = 1000;
export const PAPIERS: Papier[] = ["blanc", "ligne", "quadrille", "pointille", "seyes"];

/** Distance d'un point à un segment. */
export function distanceSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax, dy = by - ay;
  const l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** Simplification de Ramer-Douglas-Peucker (garde la pression du point conservé). */
export function simplifier(points: PointEncre[], tolerance = 0.6): PointEncre[] {
  if (points.length < 3) return points.slice();
  const garder = new Uint8Array(points.length);
  garder[0] = 1; garder[points.length - 1] = 1;
  const pile: Array<[number, number]> = [[0, points.length - 1]];
  while (pile.length) {
    const [i, j] = pile.pop()!;
    let max = 0, k = -1;
    const a = points[i]!, b = points[j]!;
    for (let m = i + 1; m < j; m++) {
      const q = points[m]!;
      // Un écart de pression compte aussi : un trait qui s'affine ne doit pas devenir uniforme.
      const d = distanceSegment(q.x, q.y, a.x, a.y, b.x, b.y) + Math.abs(q.p - (a.p + b.p) / 2) * 2;
      if (d > max) { max = d; k = m; }
    }
    if (max > tolerance && k > 0) { garder[k] = 1; pile.push([i, k], [k, j]); }
  }
  return points.filter((_, i) => garder[i]);
}

/** Le trait passe-t-il à moins de `rayon` du point ? (gomme objet) */
export function toucheTrait(t: Trait, x: number, y: number, rayon: number): boolean {
  const r = rayon + t.e / 2;
  const pts = t.points;
  if (pts.length === 1) return Math.hypot(pts[0]!.x - x, pts[0]!.y - y) <= r;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!, b = pts[i]!;
    if (distanceSegment(x, y, a.x, a.y, b.x, b.y) <= r) return true;
  }
  return false;
}

/**
 * Gomme partielle : retire les points à moins de `rayon` et coupe le trait en morceaux.
 * Les segments longs sont d'abord subdivisés, pour gommer au milieu d'une ligne droite.
 */
export function gommer(t: Trait, x: number, y: number, rayon: number, nouvelId: () => string): Trait[] {
  if (!toucheTrait(t, x, y, rayon)) return [t];
  const fins: PointEncre[] = [];
  const pas = Math.max(1, rayon / 2);
  t.points.forEach((b, i) => {
    const a = t.points[i - 1];
    if (a) {
      const n = Math.floor(Math.hypot(b.x - a.x, b.y - a.y) / pas);
      for (let k = 1; k < n; k++) { const u = k / n; fins.push({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, p: a.p + (b.p - a.p) * u }); }
    }
    fins.push(b);
  });
  const morceaux: PointEncre[][] = [[]];
  for (const q of fins) {
    if (Math.hypot(q.x - x, q.y - y) <= rayon + t.e / 2) { if (morceaux[morceaux.length - 1]!.length) morceaux.push([]); }
    else morceaux[morceaux.length - 1]!.push(q);
  }
  return morceaux.filter((m) => m.length > 1).map((m, i) => ({ ...t, id: i === 0 ? t.id : nouvelId(), points: simplifier(m, 0.3) }));
}

/** Point dans un polygone (règle pair-impair). */
export function dansPolygone(x: number, y: number, poly: ReadonlyArray<{ x: number; y: number }>): boolean {
  let dedans = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!, b = poly[j]!;
    if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) dedans = !dedans;
  }
  return dedans;
}

/** Lasso : un trait est pris si la majorité de ses points sont dans le contour. */
export function selectionLasso(traits: readonly Trait[], contour: ReadonlyArray<{ x: number; y: number }>): string[] {
  if (contour.length < 3) return [];
  return traits.filter((t) => t.points.filter((q) => dansPolygone(q.x, q.y, contour)).length * 2 > t.points.length).map((t) => t.id);
}

export function boite(traits: readonly Trait[]): { x: number; y: number; l: number; h: number } | null {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const t of traits) for (const q of t.points) { x0 = Math.min(x0, q.x - t.e); y0 = Math.min(y0, q.y - t.e); x1 = Math.max(x1, q.x + t.e); y1 = Math.max(y1, q.y + t.e); }
  return x0 === Infinity ? null : { x: x0, y: y0, l: x1 - x0, h: y1 - y0 };
}

export function deplacerTrait(t: Trait, dx: number, dy: number): Trait {
  return { ...t, points: t.points.map((q) => ({ ...q, x: q.x + dx, y: q.y + dy })) };
}

/** Largeur rendue en un point : la pression module entre 40 % et 130 % de l'épaisseur (surligneur constant). */
export const largeurEn = (t: Trait, p: number) => (t.outil === "surligneur" ? t.e : t.e * (0.4 + 0.9 * Math.max(0, Math.min(1, p))));

/**
 * Contour SVG d'un trait à largeur variable (pression) : polygone gauche + droite, bouts ronds.
 * Rendu vectoriel : net à l'impression et à tous les zooms.
 */
export function contour(t: Trait): string {
  const pts = t.points;
  const f = (n: number) => Math.round(n * 10) / 10;
  if (pts.length === 1) { const q = pts[0]!, r = largeurEn(t, q.p) / 2; return `M${f(q.x - r)},${f(q.y)}a${f(r)},${f(r)} 0 1,0 ${f(2 * r)},0a${f(r)},${f(r)} 0 1,0 ${f(-2 * r)},0Z`; }
  const g: string[] = [], d: string[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)]!, b = pts[Math.min(pts.length - 1, i + 1)]!, q = pts[i]!;
    const lg = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const nx = -(b.y - a.y) / lg, ny = (b.x - a.x) / lg, r = largeurEn(t, q.p) / 2;
    g.push(`${f(q.x + nx * r)},${f(q.y + ny * r)}`);
    d.push(`${f(q.x - nx * r)},${f(q.y - ny * r)}`);
  }
  const fin = pts[pts.length - 1]!, debut = pts[0]!;
  const rf = largeurEn(t, fin.p) / 2, rd = largeurEn(t, debut.p) / 2;
  return `M${g.join("L")}A${f(rf)},${f(rf)} 0 0,1 ${d[d.length - 1]}L${d.reverse().join("L")}A${f(rd)},${f(rd)} 0 0,1 ${g[0]}Z`;
}

/* ---------- Stockage (ADR 0011) ----------
 * Dans le .md, un bloc de code clôturé :
 *   ```grio-encre
 *   {"v":1,"id":"…","h":420,"papier":"seyes","legende":"…","x":["id effacés"]}
 *   {"id":"…","o":"s","c":"ink","e":2,"d":"x,y,p,dx,dy,dp,…"}      ← un trait par ligne
 *   ```
 * Points quantifiés au dixième d'unité (x, y) et au 1/15 de pression, en deltas.
 * Pas d'horodatage ni d'inclinaison par point : ce serait une signature dynamique (donnée quasi biométrique).
 */
export interface BlocEncre { version: 1; id: string; hauteur: number; papier: Papier; legende?: string; traits: Trait[]; /** traits effacés (fusion entre appareils) */ effaces: string[] }
interface TraitEcrit { id: string; o: "s" | "h"; c: string; e: number; d: string }

const MAX_EFFACES = 5000;
/** Plafonds (avis de l'expert sécurité) : un fichier piégé ne doit jamais geler l'app. */
export const PLAFONDS = { nombresParBloc: 500_000, nombresParTrait: 60_000, caracteresParLigne: 400_000, traits: 20_000, coordonnee: 1_000_000, legende: 300 };

/** Légende : texte brut d'une ligne, sans accent grave (il fermerait le bloc Markdown). */
export const nettoyerLegende = (s: string) => s.replace(/[\u0000-\u001f\u007f`]/g, " ").replace(/\s+/g, " ").trim().slice(0, PLAFONDS.legende);

export function encoderTrait(tr: Trait): string {
  let px = 0, py = 0, pp = 0;
  const n: number[] = [];
  for (const q of tr.points) {
    const x = Math.round(q.x * 10), y = Math.round(q.y * 10), p = Math.round(Math.max(0, Math.min(1, q.p)) * 15);
    n.push(x - px, y - py, p - pp); px = x; py = y; pp = p;
  }
  const e: TraitEcrit = { id: tr.id, o: tr.outil === "surligneur" ? "h" : "s", c: tr.couleur, e: Math.round(tr.e * 10) / 10, d: n.join(",") };
  return JSON.stringify(e);
}

/** Texte du bloc (sans les clôtures). */
export function encoder(b: BlocEncre): string {
  const entete = { v: 1, id: b.id, h: Math.round(b.hauteur), papier: b.papier, ...(b.legende && nettoyerLegende(b.legende) ? { legende: nettoyerLegende(b.legende) } : {}), ...(b.effaces.length ? { x: b.effaces.slice(-MAX_EFFACES) } : {}) };
  return [JSON.stringify(entete), ...b.traits.map(encoderTrait)].join("\n");
}

const COULEUR = /^[a-z][a-z0-9-]{0,20}$/;
const ID = /^[A-Za-z0-9_-]{1,64}$/;

function lireTrait(t: unknown): Trait | null {
  if (!t || typeof t !== "object") return null;
  const x = t as Partial<TraitEcrit>;
  if (typeof x.d !== "string" || !ID.test(String(x.id)) || !COULEUR.test(String(x.c)) || typeof x.e !== "number" || !Number.isFinite(x.e)) return null;
  if (x.d.length > PLAFONDS.caracteresParLigne) return null;
  const n = x.d.split(",").map(Number);
  if (n.length % 3 || n.length > PLAFONDS.nombresParTrait || n.some((v) => !Number.isSafeInteger(v))) return null;
  const points: PointEncre[] = [];
  let px = 0, py = 0, pp = 0;
  const C = PLAFONDS.coordonnee * 10;
  for (let i = 0; i < n.length; i += 3) {
    px += n[i]!; py += n[i + 1]!; pp += n[i + 2]!;
    if (Math.abs(px) > C || Math.abs(py) > C) return null;
    points.push({ x: px / 10, y: py / 10, p: Math.max(0, Math.min(1, pp / 15)) });
  }
  return points.length ? { id: x.id!, outil: x.o === "h" ? "surligneur" : "stylo", couleur: x.c!, e: Math.max(0.5, Math.min(60, x.e)), points } : null;
}

/** Lecture stricte sur la forme : une ligne invalide est ignorée, jamais exécutée. */
export function decoder(texte: string): BlocEncre | null {
  const lignes = texte.split("\n").filter((l) => l.trim());
  let entete: Record<string, unknown>;
  try { entete = JSON.parse(lignes[0] ?? ""); } catch { return null; }
  if (!entete || entete.v !== 1 || !ID.test(String(entete.id))) return null;
  const h = Number(entete.h);
  const traits: Trait[] = [];
  const vus = new Set<string>();
  let budget = PLAFONDS.nombresParBloc;
  for (const l of lignes.slice(1, PLAFONDS.traits + 1)) {
    if (l.length > PLAFONDS.caracteresParLigne) continue; // vérifié avant JSON.parse
    let t: Trait | null = null;
    try { t = lireTrait(JSON.parse(l)); } catch { /* ligne abîmée : ignorée */ }
    if (!t || vus.has(t.id)) continue;
    budget -= t.points.length * 3;
    if (budget < 0) break;
    vus.add(t.id); traits.push(t);
  }
  const effaces = Array.isArray(entete.x) ? entete.x.filter((i): i is string => typeof i === "string" && ID.test(i)).slice(-MAX_EFFACES) : [];
  return {
    version: 1, id: String(entete.id), hauteur: Number.isFinite(h) && h > 0 && h < 100_000 ? h : 420,
    papier: PAPIERS.includes(entete.papier as Papier) ? (entete.papier as Papier) : "blanc",
    ...(typeof entete.legende === "string" && nettoyerLegende(entete.legende) ? { legende: nettoyerLegende(entete.legende) } : {}),
    traits, effaces,
  };
}

export const blocVide = (id: string, papier: Papier = "blanc"): BlocEncre => ({ version: 1, id, hauteur: 420, papier, traits: [], effaces: [] });

/**
 * Fusion de deux versions d'un même bloc : union des traits, moins ceux effacés d'un côté.
 * La gomme partielle efface l'ancien trait et crée de nouveaux ids : rien n'est perdu ni dupliqué.
 * Commutative et idempotente.
 */
export function fusionnerBlocs(a: BlocEncre, b: BlocEncre): BlocEncre {
  const effaces = [...new Set([...a.effaces, ...b.effaces])].sort();
  const morts = new Set(effaces);
  const parId = new Map<string, Trait>();
  for (const t of [...a.traits, ...b.traits]) if (!morts.has(t.id) && !parId.has(t.id)) parId.set(t.id, t);
  // Ordre commutatif : par id (les ids de traits sont croissants dans le temps, voir idTrait).
  const legende = [a.legende, b.legende].filter(Boolean).sort().at(-1);
  return {
    version: 1, id: a.id, hauteur: Math.max(a.hauteur, b.hauteur), papier: a.papier === b.papier ? a.papier : [a.papier, b.papier].sort()[0]!,
    ...(legende ? { legende } : {}),
    traits: [...parId.values()].sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0)),
    effaces: effaces.slice(-MAX_EFFACES),
  };
}
/** Id de trait croissant dans le temps (base 36, 9 caractères) + suffixe aléatoire : l'ordre par id = l'ordre de tracé. */
export const idTrait = (maintenant: number, alea: string) => `${maintenant.toString(36).padStart(9, "0")}${alea.replace(/[^a-z0-9]/gi, "").slice(0, 6)}`;

/* ---------- Blocs dans le texte d'une note ---------- */

const BLOC = /^```grio-encre[^\n]*\n([\s\S]*?)^```[ \t]*$/gm;

/** Blocs d'encre d'un texte Markdown, dans l'ordre. */
export function blocsDe(texte: string): BlocEncre[] {
  const res: BlocEncre[] = [];
  for (const m of texte.matchAll(BLOC)) { const b = decoder(m[1] ?? ""); if (b) res.push(b); }
  return res;
}

/**
 * Le texte sans l'encre : pour la recherche, le lexique, les cartes et l'assistant IA.
 * Chaque bloc devient « [écriture manuscrite : légende] ».
 */
export function sansEncre(texte: string): string {
  return texte.replace(BLOC, (_t, corps: string) => {
    const b = decoder(corps);
    return b?.legende ? `[écriture manuscrite : ${b.legende}]` : "[écriture manuscrite]";
  });
}

/**
 * Fusion d'une note modifiée sur deux appareils, quand seule l'encre diffère :
 * même texte hors encre, mêmes blocs (par id) → union des traits. Sinon `null` (vrai conflit).
 */
export function fusionnerTexteEncre(a: string, b: string): string | null {
  const ids = (t: string) => blocsDe(t).map((x) => x.id).join("|");
  const squelette = (t: string) => t.replace(BLOC, (_m, corps: string) => `\u0000${decoder(corps)?.id ?? "?"}\u0000`);
  if (squelette(a) !== squelette(b) || ids(a) !== ids(b) || !ids(a)) return null;
  const autres = new Map(blocsDe(b).map((x) => [x.id, x]));
  return a.replace(BLOC, (m, corps: string) => {
    const x = decoder(corps);
    const y = x && autres.get(x.id);
    return x && y ? "```grio-encre\n" + encoder(fusionnerBlocs(x, y)) + "\n```" : m;
  });
}
