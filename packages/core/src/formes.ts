/**
 * Formes parfaites (J46, ADR 0043) : on garde le trait appuyé 400 ms à la fin, Grio le redresse.
 * Trait droit, ligne brisée, flèche (J51), cercle, ellipse, triangle, rectangle. Le résultat reste un trait ordinaire
 * (mêmes points, même format) : rien de nouveau à stocker, à synchroniser ou à valider.
 */
import type { PointEncre } from "./encre.js";

export type Forme = "trait" | "ligne" | "fleche" | "cercle" | "ellipse" | "triangle" | "rectangle" | "polygone";
export const NOMS_FORME: Record<Forme, string> = {
  trait: "Trait droit", ligne: "Ligne brisée", fleche: "Flèche", cercle: "Cercle", ellipse: "Ellipse", triangle: "Triangle", rectangle: "Rectangle", polygone: "Polygone",
};
/** Durée d'immobilité qui déclenche le redressement, et tolérance de mouvement (px écran). */
export const MAINTIEN_FORME_MS = 400;
export const TOLERANCE_MAINTIEN_PX = 6;

type P = { x: number; y: number };
const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y);
function distSeg(p: P, a: P, b: P): number {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0;
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}
/** Douglas-Peucker : sommets principaux d'une ligne. */
function sommets(pts: P[], tol: number): P[] {
  if (pts.length < 3) return pts.slice();
  let max = 0, k = 0;
  for (let i = 1; i < pts.length - 1; i++) { const d = distSeg(pts[i]!, pts[0]!, pts[pts.length - 1]!); if (d > max) { max = d; k = i; } }
  if (max <= tol) return [pts[0]!, pts[pts.length - 1]!];
  return [...sommets(pts.slice(0, k + 1), tol).slice(0, -1), ...sommets(pts.slice(k), tol)];
}
/** Densifie un contour (les traits sont dessinés par leur enveloppe : il faut des points réguliers). */
function densifier(coins: P[], pas: number): PointEncre[] {
  const out: PointEncre[] = [];
  for (let i = 0; i < coins.length - 1; i++) {
    const a = coins[i]!, b = coins[i + 1]!, n = Math.max(1, Math.round(dist(a, b) / pas));
    for (let j = 0; j < n; j++) out.push({ x: a.x + ((b.x - a.x) * j) / n, y: a.y + ((b.y - a.y) * j) / n, p: 0.5 });
  }
  const z = coins[coins.length - 1]!;
  out.push({ x: z.x, y: z.y, p: 0.5 });
  return out;
}
/**
 * Flèche d'un seul geste : la hampe, puis les deux barbes de la pointe (aller-retour depuis la pointe,
 * ou d'une barbe à l'autre). Les barbes sont redressées : même longueur, ±30° de part et d'autre de la hampe.
 */
function fleche(s: P[], pas: number): PointEncre[] | null {
  if (s.length < 4 || s.length > 6) return null;
  const a = s[0]!, b = s[1]!, hampe = dist(a, b);
  if (hampe < 20) return null;
  const ux = (a.x - b.x) / hampe, uy = (a.y - b.y) / hampe; // de la pointe vers l'arrière
  const reste = s.slice(2);
  const barbes: { p: P; cote: number }[] = [];
  for (const p of reste) {
    const d = dist(p, b);
    if (d < 0.12 * hampe) continue; // retour sur la pointe
    if (d > 0.6 * hampe) return null;
    const cos = ((p.x - b.x) * ux + (p.y - b.y) * uy) / d;
    const angle = (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
    if (angle < 10 || angle > 75) return null;
    barbes.push({ p, cote: Math.sign(ux * (p.y - b.y) - uy * (p.x - b.x)) });
  }
  if (barbes.length !== 2 || barbes[0]!.cote === barbes[1]!.cote) return null;
  const l = (dist(barbes[0]!.p, b) + dist(barbes[1]!.p, b)) / 2;
  const t = Math.PI / 6;
  const barbe = (sg: number) => ({ x: b.x + l * (ux * Math.cos(t) - sg * uy * Math.sin(t)), y: b.y + l * (uy * Math.cos(t) + sg * ux * Math.sin(t)) });
  return densifier([a, b, barbe(1), b, barbe(-1)], pas);
}
const longueur = (pts: P[]) => pts.reduce((s, p, i) => (i ? s + dist(pts[i - 1]!, p) : 0), 0);

/** Reconnaît la forme voulue ; null si le geste ne ressemble à rien de net (on garde alors le trait tel quel). */
export function reconnaitreForme(points: readonly PointEncre[]): { forme: Forme; points: PointEncre[] } | null {
  if (points.length < 4) return null;
  const pts = points.map((p) => ({ x: p.x, y: p.y }));
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const diag = Math.hypot(x1 - x0, y1 - y0);
  const L = longueur(pts);
  if (diag < 12 || L < 16) return null;
  const pas = Math.max(2, diag / 60);
  const ferme = dist(pts[0]!, pts[pts.length - 1]!) < Math.max(0.2 * diag, 0.08 * L);

  if (!ferme) {
    const a = pts[0]!, b = pts[pts.length - 1]!;
    const ecart = Math.max(...pts.map((p) => distSeg(p, a, b)));
    if (ecart < 0.08 * dist(a, b)) return { forme: "trait", points: densifier([a, b], pas) };
    const s = sommets(pts, 0.06 * diag);
    const f = fleche(s, pas);
    if (f) return { forme: "fleche", points: f };
    if (s.length <= 5 && s.every((p) => pts.some((q) => dist(p, q) < 1e-9))) {
      const erreur = pts.reduce((m, p) => Math.max(m, Math.min(...s.slice(1).map((q, i) => distSeg(p, s[i]!, q)))), 0);
      if (erreur < 0.07 * diag) return { forme: "ligne", points: densifier(s, pas) };
    }
    return null;
  }

  // Fermé : ellipse ou polygone, selon ce qui colle le mieux.
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = Math.max(1, (x1 - x0) / 2), ry = Math.max(1, (y1 - y0) / 2);
  const errEllipse = pts.reduce((s, p) => s + Math.abs(Math.hypot((p.x - cx) / rx, (p.y - cy) / ry) - 1), 0) / pts.length;
  const errRect = pts.reduce((s, p) => s + Math.min(Math.abs(p.x - x0), Math.abs(p.x - x1), Math.abs(p.y - y0), Math.abs(p.y - y1)), 0) / pts.length / diag;
  const boucle = sommets(pts, 0.07 * diag);
  const coins = boucle.slice(0, -1).length >= 3 ? boucle.slice(0, -1) : boucle;
  // Les coins trop proches (départ/arrivée qui se chevauchent) fusionnent.
  const uniques = coins.filter((p, i) => coins.findIndex((q) => dist(p, q) < 0.12 * diag) === i);

  if (errRect < 0.035 && errRect < errEllipse * 0.6 && uniques.length >= 4) {
    return { forme: "rectangle", points: densifier([{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }, { x: x0, y: y0 }], pas) };
  }
  if (errEllipse < 0.1 && uniques.length >= 5) {
    const rond = Math.abs(rx - ry) / Math.max(rx, ry) < 0.18;
    const r = (rx + ry) / 2, n = 72;
    const ellipse: PointEncre[] = Array.from({ length: n + 1 }, (_, i) => {
      const t = (i / n) * Math.PI * 2 - Math.PI / 2;
      return { x: cx + (rond ? r : rx) * Math.cos(t), y: cy + (rond ? r : ry) * Math.sin(t), p: 0.5 };
    });
    return { forme: rond ? "cercle" : "ellipse", points: ellipse };
  }
  if (uniques.length === 3 || uniques.length === 4 || uniques.length === 5) {
    const poly = [...uniques, uniques[0]!];
    const erreur = pts.reduce((m, p) => Math.max(m, Math.min(...poly.slice(1).map((q, i) => distSeg(p, poly[i]!, q)))), 0);
    if (erreur < 0.08 * diag) {
      if (uniques.length === 4 && errRect < 0.05) return { forme: "rectangle", points: densifier([{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }, { x: x0, y: y0 }], pas) };
      return { forme: uniques.length === 3 ? "triangle" : "polygone", points: densifier(poly, pas) };
    }
  }
  return null;
}

/**
 * Suivi du maintien : on l'alimente à chaque mouvement ; il dit quand le pointeur est resté immobile
 * assez longtemps. Indépendant du DOM pour être testé seul.
 */
export function suiviMaintien(duree = MAINTIEN_FORME_MS, tolerance = TOLERANCE_MAINTIEN_PX) {
  let ancre: { x: number; y: number; t: number } | null = null;
  return {
    bouger(x: number, y: number, t: number) { if (!ancre || Math.hypot(x - ancre.x, y - ancre.y) > tolerance) ancre = { x, y, t }; },
    immobileDepuis: (t: number) => (ancre ? t - ancre.t : 0),
    pret: (t: number) => !!ancre && t - ancre.t >= duree,
    oublier() { ancre = null; },
  };
}
