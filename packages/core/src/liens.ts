/**
 * Liens entre notes (J7) : `[[id|Titre affiché]]` (forme écrite par Grio, survit aux renommages)
 * ou `[[Titre]]` (forme tapée à la main, résolue par titre). Rétroliens, mentions non reliées,
 * recherche et carte des liens. Tout est calculé à la demande, sur l'appareil.
 */
import { titreDeNote } from "./coffre.js";
import { sansEncre } from "./encre.js";

export interface NoteLiable {
  id: string;
  titre: string;
  texte: string;
  espaceId?: string;
  modifieLe: string;
}

export interface Lien {
  /** Ce qui est écrit avant « | » (id) ou le titre seul. */
  cible: string;
  affiche: string;
  /** Position dans le texte. */
  index: number;
}

const MOTIF = /\[\[([^\[\]|\n]{1,200})(?:\|([^\[\]\n]{1,200}))?\]\]/g;

export function liensDe(texte: string): Lien[] {
  const res: Lien[] = [];
  for (const m of texte.matchAll(MOTIF)) {
    const cible = m[1]!.trim();
    res.push({ cible, affiche: (m[2] ?? m[1]!).trim(), index: m.index ?? 0 });
  }
  return res;
}

/** Minuscules, sans accents ni ponctuation doublée : « Élève » ≈ « eleve ». */
export function normaliser(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

/** Id de la note visée par un lien, ou `undefined` si elle n'existe pas (encore). */
export function resoudre(lien: Pick<Lien, "cible">, notes: readonly NoteLiable[]): string | undefined {
  if (notes.some((n) => n.id === lien.cible)) return lien.cible;
  const t = normaliser(lien.cible);
  return notes.find((n) => normaliser(titreDeNote(n)) === t)?.id;
}

/** Phrase (ligne) autour d'une position, nettoyée de la syntaxe de lien. */
function contexte(texte: string, index: number): string {
  const debut = texte.lastIndexOf("\n", index) + 1;
  const fin = texte.indexOf("\n", index);
  const ligne = texte.slice(debut, fin < 0 ? undefined : fin);
  return ligne.replace(MOTIF, (_m, a: string, b?: string) => (b ?? a).trim()).replace(/^[#>\-*\s]+/, "").trim().slice(0, 160);
}

export interface Retrolien { source: string; contexte: string }

/** Notes qui renvoient vers `id`, avec la phrase où le lien apparaît. */
export function retroliens(id: string, notes: readonly NoteLiable[]): Retrolien[] {
  const res: Retrolien[] = [];
  for (const n of notes) {
    if (n.id === id) continue;
    const l = liensDe(n.texte).find((x) => resoudre(x, notes) === id);
    if (l) res.push({ source: n.id, contexte: contexte(n.texte, l.index) });
  }
  return res;
}

/**
 * Notes qui citent le titre de `id` sans lien. Titres de moins de 4 lettres ignorés
 * (trop de faux positifs : « TD », « Cas »…). Mot entier, sans accents ni casse.
 */
export function mentionsNonReliees(id: string, notes: readonly NoteLiable[]): Retrolien[] {
  const cible = notes.find((n) => n.id === id);
  if (!cible) return [];
  const titre = normaliser(titreDeNote(cible));
  if (titre.length < 4 || titre === "sans titre") return [];
  const echappe = titre.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const motif = new RegExp(`(^|[^a-z0-9])${echappe}($|[^a-z0-9])`);
  const res: Retrolien[] = [];
  for (const n of notes) {
    if (n.id === id) continue;
    if (liensDe(n.texte).some((l) => resoudre(l, notes) === id)) continue;
    const sansLiens = n.texte.replace(MOTIF, " ");
    const plat = normaliser(sansLiens);
    const m = motif.exec(plat);
    if (!m) continue;
    // `normaliser` garde la longueur pour le latin courant : on retrouve la ligne d'origine.
    res.push({ source: n.id, contexte: contexte(sansLiens, Math.min(m.index + m[1]!.length, sansLiens.length - 1)) });
  }
  return res;
}

/** Remplace la première mention non reliée de `titre` par un lien vers `id`. */
export function relierMention(texte: string, id: string, titre: string): string {
  const t = normaliser(titre);
  const plat = normaliser(texte);
  // On cherche dans le texte normalisé, puis on remplace au même endroit dans l'original.
  if (plat.length !== texte.normalize("NFC").length) {
    const i = texte.toLowerCase().indexOf(titre.toLowerCase());
    return i < 0 ? texte : `${texte.slice(0, i)}[[${id}|${texte.slice(i, i + titre.length)}]]${texte.slice(i + titre.length)}`;
  }
  const i = plat.indexOf(t);
  if (i < 0) return texte;
  return `${texte.slice(0, i)}[[${id}|${texte.slice(i, i + titre.length)}]]${texte.slice(i + titre.length)}`;
}

/** Texte affichable : liens remplacés par leur libellé, sans syntaxe Markdown, espaces réduits. */
function plat(texte: string): string {
  return texte.replace(MOTIF, (_m, a: string, b?: string) => (b ?? a)).replace(/[*_`#>]+/g, "").replace(/\s+/g, " ").trim();
}

/**
 * Extrait autour du premier mot, pris dans le texte D'ORIGINE (accents et majuscules gardés).
 * `normaliser` garde la longueur pour le latin courant ; sinon on montre le début du texte.
 */
function extraitDe(original: string, normalise: string, mot: string): { extrait: string; debut: number } {
  const i = normalise.indexOf(mot);
  const source = original.length === normalise.length ? original : normalise;
  if (i < 0) return { extrait: source.slice(0, 120), debut: -1 };
  const depart = Math.max(0, i - 40);
  return { extrait: (depart > 0 ? "…" : "") + source.slice(depart, depart + 140), debut: i - depart + (depart > 0 ? 1 : 0) };
}

export interface Resultat { id: string; score: number; extrait: string; debut: number; longueur: number }

/**
 * Recherche plein texte : tous les mots doivent apparaître (titre ou texte), sans accents ni casse.
 * Le titre compte plus que le texte, puis la fraîcheur départage. L'extrait entoure le premier mot.
 */
export function rechercher(requete: string, notes: readonly NoteLiable[]): Resultat[] {
  const mots = normaliser(requete).split(" ").filter(Boolean);
  if (!mots.length) return [];
  const res: Resultat[] = [];
  for (const n of notes) {
    const titre = normaliser(titreDeNote(n));
    const original = plat(n.texte);
    const corps = normaliser(original);
    if (!mots.every((m) => titre.includes(m) || corps.includes(m))) continue;
    const score = mots.reduce((s, m) => s + (titre.startsWith(m) ? 6 : titre.includes(m) ? 4 : 0) + (corps.includes(m) ? 1 : 0), 0);
    res.push({ id: n.id, score, ...extraitDe(original, corps, mots[0]!), longueur: mots[0]!.length });
  }
  const parId = new Map(notes.map((n) => [n.id, n.modifieLe]));
  return res.sort((a, b) => b.score - a.score || (parId.get(b.id) ?? "").localeCompare(parId.get(a.id) ?? ""));
}

export interface Graphe { noeuds: string[]; aretes: Array<[string, string]> }

/** Graphe des liens résolus (sans doublon ni boucle, non orienté pour l'affichage). */
export function grapheDesLiens(notes: readonly NoteLiable[]): Graphe {
  const vues = new Set<string>();
  const aretes: Array<[string, string]> = [];
  const lies = new Set<string>();
  for (const n of notes) {
    for (const l of liensDe(n.texte)) {
      const c = resoudre(l, notes);
      if (!c || c === n.id) continue;
      const cle = [n.id, c].sort().join("→");
      if (vues.has(cle)) continue;
      vues.add(cle);
      aretes.push([n.id, c]);
      lies.add(n.id); lies.add(c);
    }
  }
  return { noeuds: notes.map((n) => n.id).filter((id) => lies.has(id)), aretes };
}

/**
 * Disposition par forces, déterministe (même graphe = même carte, pas de nœuds qui sautent).
 * Positions dans [0, 1] × [0, 1].
 * J46 : la répulsion ne regarde que les cases voisines d'une grille (coût linéaire, pas quadratique),
 * et le nombre d'itérations baisse avec la taille : 500 nœuds se disposent en quelques dizaines de ms.
 */
export function disposer(g: Graphe, iterations = Math.max(60, Math.min(250, Math.round(30000 / Math.max(1, g.noeuds.length))))): Map<string, { x: number; y: number }> {
  const n = g.noeuds.length;
  const pos = g.noeuds.map((_, i) => {
    const a = (2 * Math.PI * i) / Math.max(1, n);
    const r = 0.35 + 0.05 * ((i * 7) % 3);
    return { x: 0.5 + r * Math.cos(a), y: 0.5 + r * Math.sin(a) };
  });
  const indice = new Map(g.noeuds.map((id, i) => [id, i]));
  const aretes = g.aretes.map(([a, b]) => [indice.get(a), indice.get(b)] as const).filter((x): x is readonly [number, number] => x[0] !== undefined && x[1] !== undefined);
  const k = Math.sqrt(1 / Math.max(1, n)) * 0.6;
  // Au-delà de 3k, la répulsion est négligeable : une grille de pas 3k suffit.
  const pasGrille = Math.max(0.02, 3 * k), cotes = Math.ceil(1 / pasGrille) + 1;
  const d = pos.map(() => ({ x: 0, y: 0 }));
  for (let t = 0; t < iterations; t++) {
    const temp = 0.08 * (1 - t / iterations) + 0.002;
    for (const v of d) { v.x = 0; v.y = 0; }
    const grille = new Map<number, number[]>();
    pos.forEach((p, i) => { const c = Math.floor(p.x / pasGrille) * cotes + Math.floor(p.y / pasGrille); const l = grille.get(c); if (l) l.push(i); else grille.set(c, [i]); });
    for (let i = 0; i < n; i++) {
      const gx = Math.floor(pos[i]!.x / pasGrille), gy = Math.floor(pos[i]!.y / pasGrille);
      for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
        for (const j of grille.get((gx + ox) * cotes + gy + oy) ?? []) {
          if (j <= i) continue;
          const dx = pos[i]!.x - pos[j]!.x, dy = pos[i]!.y - pos[j]!.y;
          const dist = Math.max(0.01, Math.hypot(dx, dy));
          const f = (k * k) / dist;
          d[i]!.x += (dx / dist) * f; d[i]!.y += (dy / dist) * f;
          d[j]!.x -= (dx / dist) * f; d[j]!.y -= (dy / dist) * f;
        }
      }
    }
    for (const [i, j] of aretes) {
      const dx = pos[i]!.x - pos[j]!.x, dy = pos[i]!.y - pos[j]!.y;
      const dist = Math.max(0.01, Math.hypot(dx, dy));
      const f = (dist * dist) / k;
      d[i]!.x -= (dx / dist) * f; d[i]!.y -= (dy / dist) * f;
      d[j]!.x += (dx / dist) * f; d[j]!.y += (dy / dist) * f;
    }
    for (let i = 0; i < n; i++) {
      // Légère gravité vers le centre : les groupes isolés ne partent pas aux bords.
      d[i]!.x += (0.5 - pos[i]!.x) * 0.05; d[i]!.y += (0.5 - pos[i]!.y) * 0.05;
      const l = Math.max(1e-6, Math.hypot(d[i]!.x, d[i]!.y));
      pos[i]!.x = Math.min(0.95, Math.max(0.05, pos[i]!.x + (d[i]!.x / l) * Math.min(l, temp)));
      pos[i]!.y = Math.min(0.95, Math.max(0.05, pos[i]!.y + (d[i]!.y / l) * Math.min(l, temp)));
    }
  }
  return new Map(g.noeuds.map((id, i) => [id, pos[i]!]));
}

/** Nombre de liens de chaque note (calculé une fois, pas nœud par nœud). */
export function degres(g: Graphe): Map<string, number> {
  const m = new Map<string, number>();
  for (const [a, b] of g.aretes) { m.set(a, (m.get(a) ?? 0) + 1); m.set(b, (m.get(b) ?? 0) + 1); }
  return m;
}

/** Au-delà de ce nombre de notes, la carte entière devient illisible : on montre une vue choisie. */
export const NOEUDS_CARTE_MAX = 150;

/**
 * Ce que la carte montre (J46) : tout si le graphe est petit ; sinon le voisinage (à 2 liens) de la note
 * choisie, ou à défaut les notes les plus reliées. Toujours au plus `max` nœuds.
 */
export function vueCarte(g: Graphe, centre: string | null, max = NOEUDS_CARTE_MAX): { graphe: Graphe; partielle: boolean; mode: "tout" | "voisinage" | "plus-reliees" } {
  if (g.noeuds.length <= max && !centre) return { graphe: g, partielle: false, mode: "tout" };
  const deg = degres(g);
  let garde: Set<string>;
  let mode: "voisinage" | "plus-reliees";
  if (centre && g.noeuds.includes(centre)) {
    mode = "voisinage";
    const adj = new Map<string, string[]>();
    for (const [a, b] of g.aretes) { (adj.get(a) ?? adj.set(a, []).get(a)!).push(b); (adj.get(b) ?? adj.set(b, []).get(b)!).push(a); }
    garde = new Set([centre]);
    let front = [centre];
    for (let saut = 0; saut < 2 && garde.size < max; saut++) {
      const suivant: string[] = [];
      // Les voisins les plus reliés d'abord, si la place manque.
      for (const id of front) for (const v of [...(adj.get(id) ?? [])].sort((x, y) => (deg.get(y) ?? 0) - (deg.get(x) ?? 0))) {
        if (garde.size >= max) break;
        if (!garde.has(v)) { garde.add(v); suivant.push(v); }
      }
      front = suivant;
    }
  } else {
    mode = "plus-reliees";
    garde = new Set([...g.noeuds].sort((a, b) => (deg.get(b) ?? 0) - (deg.get(a) ?? 0) || a.localeCompare(b)).slice(0, max));
  }
  const aretes = g.aretes.filter(([a, b]) => garde.has(a) && garde.has(b));
  return { graphe: { noeuds: g.noeuds.filter((id) => garde.has(id)), aretes }, partielle: garde.size < g.noeuds.length, mode };
}

/* ------------------------------------------------------------------ */
/* Index incrémental : seules les notes modifiées sont réanalysées.     */
/* Sert l'écran Notes, Ctrl K, les rétroliens, et plus tard l'outil MCP. */
/* ------------------------------------------------------------------ */

interface Entree {
  note: NoteLiable;
  titre: string;
  titreN: string;
  corps: string;
  corpsN: string;
  liens: Lien[];
}

export interface Sortant { cible?: string; affiche: string }

export class IndexNotes {
  private entrees = new Map<string, Entree>();
  private parTitre = new Map<string, string>();
  private retro: Map<string, Retrolien[]> | null = null;

  /** Met l'index à jour ; une note dont l'objet n'a pas changé n'est pas réanalysée. */
  maj(notes: readonly NoteLiable[]): this {
    const vues = new Set<string>();
    let change = false;
    for (const n of notes) {
      vues.add(n.id);
      const e = this.entrees.get(n.id);
      if (e && e.note.texte === n.texte && e.note.titre === n.titre) { e.note = n; continue; }
      const titre = titreDeNote(n);
      const corps = plat(sansEncre(n.texte));
      this.entrees.set(n.id, { note: n, titre, titreN: normaliser(titre), corps, corpsN: normaliser(corps), liens: liensDe(n.texte) });
      change = true;
    }
    for (const id of [...this.entrees.keys()]) if (!vues.has(id)) { this.entrees.delete(id); change = true; }
    if (change) {
      this.parTitre = new Map();
      // La plus récente gagne si deux notes ont le même titre.
      const tries = [...this.entrees.values()].sort((a, b) => a.note.modifieLe.localeCompare(b.note.modifieLe));
      for (const e of tries) this.parTitre.set(e.titreN, e.note.id);
      this.retro = null;
    }
    return this;
  }

  get taille() { return this.entrees.size; }
  titre(id: string): string | undefined { return this.entrees.get(id)?.titre; }

  resoudre(cible: string): string | undefined {
    return this.entrees.has(cible) ? cible : this.parTitre.get(normaliser(cible));
  }

  sortants(id: string): Sortant[] {
    const e = this.entrees.get(id);
    if (!e) return [];
    const vus = new Set<string>();
    const res: Sortant[] = [];
    for (const l of e.liens) {
      const cible = this.resoudre(l.cible);
      const cle = cible ?? `?${l.affiche}`;
      if (cible === id || vus.has(cle)) continue;
      vus.add(cle);
      res.push(cible ? { cible, affiche: this.titre(cible)! } : { affiche: l.affiche });
    }
    return res;
  }

  retroliens(id: string): Retrolien[] {
    if (!this.retro) {
      this.retro = new Map();
      for (const e of this.entrees.values()) {
        const deja = new Set<string>();
        for (const l of e.liens) {
          const c = this.resoudre(l.cible);
          if (!c || c === e.note.id || deja.has(c)) continue;
          deja.add(c);
          const liste = this.retro.get(c) ?? [];
          liste.push({ source: e.note.id, contexte: contexte(e.note.texte, l.index) });
          this.retro.set(c, liste);
        }
      }
    }
    return this.retro.get(id) ?? [];
  }

  chercher(requete: string, limite = 50): Resultat[] {
    const mots = normaliser(requete).split(" ").filter(Boolean);
    if (!mots.length) return [];
    const res: Resultat[] = [];
    for (const e of this.entrees.values()) {
      if (!mots.every((m) => e.titreN.includes(m) || e.corpsN.includes(m))) continue;
      const score = mots.reduce((s, m) => s + (e.titreN.startsWith(m) ? 6 : e.titreN.includes(m) ? 4 : 0) + (e.corpsN.includes(m) ? 1 : 0), 0);
      res.push({ id: e.note.id, score, ...extraitDe(e.corps, e.corpsN, mots[0]!), longueur: mots[0]!.length });
    }
    return res
      .sort((a, b) => b.score - a.score || this.entrees.get(b.id)!.note.modifieLe.localeCompare(this.entrees.get(a.id)!.note.modifieLe))
      .slice(0, limite);
  }

  graphe(): Graphe {
    const vues = new Set<string>();
    const aretes: Array<[string, string]> = [];
    const lies = new Set<string>();
    for (const e of this.entrees.values()) for (const s of this.sortants(e.note.id)) {
      if (!s.cible) continue;
      const cle = [e.note.id, s.cible].sort().join("→");
      if (vues.has(cle)) continue;
      vues.add(cle); aretes.push([e.note.id, s.cible]); lies.add(e.note.id); lies.add(s.cible);
    }
    return { noeuds: [...this.entrees.keys()].filter((id) => lies.has(id)), aretes };
  }
}
