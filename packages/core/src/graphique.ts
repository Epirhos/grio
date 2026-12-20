/**
 * Graphiques dans les notes (J46, ADR 0043). Un bloc « grio-graphique » en texte lisible :
 *
 *   type: barres            (barres | courbe | camembert | nuage)
 *   titre: Mes notes
 *   source: tableau         (le tableau juste au-dessus, suivi en direct)
 *
 * ou des données écrites : « Maths: 14,5 » (une série), « Lundi: 2; 3 » + « séries: Maths; Physique »,
 * et pour un nuage « 1,5; 3 » (x; y). Au plus 5 séries (couleurs validées) et 60 points.
 */
import { evaluerGrille, formaterNombre, nombreDe } from "./tableur.js";

export type TypeGraphique = "barres" | "courbe" | "camembert" | "nuage";
export const TYPES_GRAPHIQUE: TypeGraphique[] = ["barres", "courbe", "camembert", "nuage"];
export const NOMS_GRAPHIQUE: Record<TypeGraphique, string> = { barres: "Barres", courbe: "Courbe", camembert: "Camembert", nuage: "Nuage de points" };
export const SERIES_MAX = 5;
export const POINTS_MAX = 60;

export interface Serie { nom: string; valeurs: (number | null)[] }
export interface Donnees { etiquettes: string[]; series: Serie[]; /** nuage : couples x;y */ points?: Array<{ x: number; y: number }>; tronque?: boolean }
export interface SpecGraphique { type: TypeGraphique; titre: string; source: "tableau" | "ecrit"; lignes: string[]; nomsSeries: string[] }

export function lireGraphique(texte: string): SpecGraphique {
  const spec: SpecGraphique = { type: "barres", titre: "", source: "ecrit", lignes: [], nomsSeries: [] };
  for (const brut of texte.split("\n")) {
    const l = brut.trim();
    if (!l) continue;
    const m = /^(type|titre|source|s[ée]ries)\s*:\s*(.*)$/i.exec(l);
    if (m) {
      const cle = m[1]!.toLowerCase(), v = m[2]!.trim();
      if (cle === "type" && (TYPES_GRAPHIQUE as string[]).includes(v.toLowerCase())) spec.type = v.toLowerCase() as TypeGraphique;
      else if (cle === "titre") spec.titre = v.slice(0, 120);
      else if (cle === "source") spec.source = /tableau/i.test(v) ? "tableau" : "ecrit";
      else spec.nomsSeries = v.split(";").map((s) => s.trim()).filter(Boolean).slice(0, SERIES_MAX);
      continue;
    }
    spec.lignes.push(l);
  }
  return spec;
}

export function ecrireGraphique(s: SpecGraphique): string {
  return [`type: ${s.type}`, ...(s.titre ? [`titre: ${s.titre}`] : []), ...(s.source === "tableau" ? ["source: tableau"] : []),
    ...(s.source === "ecrit" && s.nomsSeries.length ? [`séries: ${s.nomsSeries.join("; ")}`] : []), ...(s.source === "ecrit" ? s.lignes : [])].join("\n");
}

/** Données écrites dans le bloc. */
export function donneesEcrites(s: SpecGraphique): Donnees {
  if (s.type === "nuage") {
    const points = s.lignes.map((l) => l.split(";").map((x) => nombreDe(x.trim()))).filter((p): p is [number, number] => p.length >= 2 && p[0] !== null && p[1] !== null).map(([x, y]) => ({ x, y }));
    return { etiquettes: [], series: [], points: points.slice(0, POINTS_MAX * 4), tronque: points.length > POINTS_MAX * 4 };
  }
  const lignes = s.lignes.map((l) => { const i = l.lastIndexOf(":"); return i > 0 ? { e: l.slice(0, i).trim(), v: l.slice(i + 1).split(";").map((x) => nombreDe(x.trim())) } : null; }).filter((x): x is { e: string; v: (number | null)[] } => !!x && x.v.some((n) => n !== null));
  const n = Math.min(SERIES_MAX, Math.max(1, ...lignes.map((l) => l.v.length)));
  return {
    etiquettes: lignes.slice(0, POINTS_MAX).map((l) => l.e.slice(0, 40)),
    series: Array.from({ length: n }, (_, i) => ({ nom: s.nomsSeries[i] ?? (n === 1 ? s.titre || "Valeur" : `Série ${i + 1}`), valeurs: lignes.slice(0, POINTS_MAX).map((l) => l.v[i] ?? null) })),
    tronque: lignes.length > POINTS_MAX,
  };
}

/**
 * Données d'un tableau (formules calculées) : 1re ligne = noms des séries, 1re colonne = étiquettes.
 * Les colonnes sans aucun nombre sont ignorées. Nuage : les deux premières colonnes numériques.
 */
export function donneesDeTableau(grille: readonly (readonly string[])[], type: TypeGraphique): Donnees {
  const g = evaluerGrille(grille);
  const entete = g[0] ?? [];
  const corps = g.slice(1);
  const cols = entete.map((_, c) => c).filter((c) => c > 0 && corps.some((l) => nombreDe(l[c] ?? "") !== null));
  if (type === "nuage") {
    const [cx, cy] = cols;
    if (cx === undefined || cy === undefined) return { etiquettes: [], series: [], points: [] };
    const points = corps.map((l) => ({ x: nombreDe(l[cx] ?? ""), y: nombreDe(l[cy] ?? "") })).filter((p): p is { x: number; y: number } => p.x !== null && p.y !== null);
    return { etiquettes: [entete[cx] ?? "x", entete[cy] ?? "y"], series: [], points };
  }
  const lignes = corps.filter((l) => cols.some((c) => nombreDe(l[c] ?? "") !== null)).slice(0, POINTS_MAX);
  return {
    etiquettes: lignes.map((l) => (l[0] ?? "").slice(0, 40)),
    series: cols.slice(0, SERIES_MAX).map((c) => ({ nom: entete[c] || `Colonne ${c + 1}`, valeurs: lignes.map((l) => nombreDe(l[c] ?? "")) })),
    tronque: cols.length > SERIES_MAX || corps.length > POINTS_MAX,
  };
}

/** Graduations « rondes » (1, 2, 2,5, 5 × 10ⁿ) couvrant [min, max], zéro inclus pour les barres. */
export function graduations(min: number, max: number, cible = 5): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [0, 1];
  if (min === max) { max = min + (Math.abs(min) || 1); }
  const brut = (max - min) / cible;
  const p = 10 ** Math.floor(Math.log10(brut));
  const pas = [1, 2, 2.5, 5, 10].map((m) => m * p).find((x) => x >= brut) ?? 10 * p;
  const debut = Math.floor(min / pas) * pas, fin = Math.ceil(max / pas) * pas;
  const out: number[] = [];
  for (let v = debut; v <= fin + pas / 2; v += pas) out.push(Number((Math.round(v / pas) * pas).toPrecision(12)));
  return out;
}

/** Résumé lisible par un lecteur d'écran (et affiché sous « Voir les données »). */
export function texteAlternatif(type: TypeGraphique, titre: string, d: Donnees): string {
  const nom = `${NOMS_GRAPHIQUE[type]}${titre ? ` « ${titre} »` : ""}`;
  if (type === "nuage") return `${nom} : ${d.points?.length ?? 0} points.`;
  if (!d.etiquettes.length) return `${nom} : aucune donnée.`;
  const parSerie = d.series.map((s) => {
    const items = d.etiquettes.map((e, i) => (s.valeurs[i] === null ? null : `${e} ${formaterNombre(s.valeurs[i]!)}`)).filter(Boolean);
    return `${d.series.length > 1 ? `${s.nom} : ` : ""}${items.slice(0, 12).join(", ")}${items.length > 12 ? "…" : ""}`;
  });
  return `${nom}. ${parSerie.join(" ; ")}.`;
}
