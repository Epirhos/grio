/**
 * Tableur léger (J46, ADR 0043) : une cellule qui commence par « = » est une formule.
 * Liste fermée : SOMME, MOYENNE, MIN, MAX, NB, SI, ARRONDI, ABS ; références A1 et plages A1:B5 ;
 * + - * / ^, comparaisons (pour SI), parenthèses. Décimales à la française (3,5).
 * Aucun eval : un petit analyseur écrit ici, qui ne sait rien faire d'autre.
 */

export type Valeur = number | string | boolean;
export class ErreurFormule extends Error {
  constructor(public code: "#ERREUR" | "#DIV/0" | "#REF" | "#CYCLE" | "#NOM") { super(code); }
}

export const FONCTIONS_TABLEUR = ["SOMME", "MOYENNE", "MIN", "MAX", "NB", "SI", "ARRONDI", "ABS"] as const;

/** « 3,5 », « 1 200 », « 12 % » → nombre ; sinon null. */
export function nombreDe(s: string): number | null {
  const t = s.replace(/[\s\u00a0\u202f]/g, "").replace(",", ".");
  const pct = t.endsWith("%");
  const n = Number(pct ? t.slice(0, -1) : t);
  return t && Number.isFinite(n) && /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?%?$/i.test(t) ? (pct ? n / 100 : n) : null;
}

export function formaterNombre(n: number): string {
  if (!Number.isFinite(n)) return "#ERREUR";
  const r = Math.round(n * 1e9) / 1e9;
  return r.toLocaleString("fr-FR", { maximumFractionDigits: 6 }).replace(/\u202f/g, " ");
}

/** « B3 » → { c: 1, l: 2 } (indices à partir de 0). */
export function celluleDe(ref: string): { c: number; l: number } | null {
  const m = /^([A-Z]{1,2})(\d{1,4})$/.exec(ref.toUpperCase());
  if (!m) return null;
  const c = [...m[1]!].reduce((s, ch) => s * 26 + ch.charCodeAt(0) - 64, 0) - 1;
  return { c, l: Number(m[2]) - 1 };
}
export const nomColonne = (c: number): string => (c < 26 ? String.fromCharCode(65 + c) : nomColonne(Math.floor(c / 26) - 1) + String.fromCharCode(65 + (c % 26)));

type Jeton = { t: "nb"; v: number } | { t: "txt"; v: string } | { t: "ref"; v: string } | { t: "id"; v: string } | { t: "op"; v: string };

function decouper(src: string): Jeton[] {
  const out: Jeton[] = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i]!;
    if (/\s/.test(ch)) { i++; continue; }
    if (ch === '"') { const f = src.indexOf('"', i + 1); if (f < 0) throw new ErreurFormule("#ERREUR"); out.push({ t: "txt", v: src.slice(i + 1, f) }); i = f + 1; continue; }
    const nb = /^\d+(?:[.,]\d+)?/.exec(src.slice(i));
    // « 1,5 » est un nombre seulement hors d'une liste d'arguments ambiguë : on exige un chiffre après la virgule ET pas d'espace.
    if (nb) { out.push({ t: "nb", v: Number(nb[0].replace(",", ".")) }); i += nb[0].length; continue; }
    const id = /^[A-Za-z]+\d*/.exec(src.slice(i));
    if (id) {
      const w = id[0].toUpperCase();
      out.push(/^[A-Z]{1,2}\d+$/.test(w) ? { t: "ref", v: w } : { t: "id", v: w });
      i += id[0].length; continue;
    }
    const op = /^(<=|>=|<>|[-+*/^(),;:<>=&])/.exec(src.slice(i));
    if (op) { out.push({ t: "op", v: op[0] }); i += op[0].length; continue; }
    throw new ErreurFormule("#ERREUR");
  }
  return out;
}

/**
 * Évalue toutes les formules d'une grille (première ligne comprise : c'est souvent l'en-tête).
 * Renvoie la grille affichée : formules remplacées par leur résultat (ou un code d'erreur).
 */
export function evaluerGrille(grille: readonly (readonly string[])[]): string[][] {
  const memo = new Map<string, Valeur | ErreurFormule>();
  const enCours = new Set<string>();

  const valeurCellule = (c: number, l: number): Valeur => {
    const brut = grille[l]?.[c];
    if (brut === undefined) throw new ErreurFormule("#REF");
    const cle = `${c},${l}`;
    const deja = memo.get(cle);
    if (deja instanceof ErreurFormule) throw deja;
    if (deja !== undefined) return deja;
    const t = brut.trim();
    if (!t.startsWith("=")) { const n = nombreDe(t); return n ?? t; }
    if (enCours.has(cle)) throw new ErreurFormule("#CYCLE");
    enCours.add(cle);
    try { const v = evaluerFormule(t.slice(1)); memo.set(cle, v); return v; }
    catch (e) { const err = e instanceof ErreurFormule ? e : new ErreurFormule("#ERREUR"); memo.set(cle, err); throw err; }
    finally { enCours.delete(cle); }
  };

  const plage = (a: string, b: string): Valeur[] => {
    const p = celluleDe(a), q = celluleDe(b);
    if (!p || !q) throw new ErreurFormule("#REF");
    const out: Valeur[] = [];
    for (let l = Math.min(p.l, q.l); l <= Math.max(p.l, q.l); l++) for (let c = Math.min(p.c, q.c); c <= Math.max(p.c, q.c); c++) out.push(valeurCellule(c, l));
    return out;
  };

  function evaluerFormule(src: string): Valeur {
    const j = decouper(src);
    let k = 0;
    const voir = () => j[k];
    const prendre = (v?: string) => { const x = j[k]; if (!x || (v !== undefined && !(x.t === "op" && x.v === v))) throw new ErreurFormule("#ERREUR"); k++; return x; };
    const num = (v: Valeur): number => {
      if (typeof v === "number") return v;
      if (typeof v === "boolean") return v ? 1 : 0;
      if (v === "") return 0;
      const n = nombreDe(v); if (n === null) throw new ErreurFormule("#ERREUR"); return n;
    };

    // Arguments d'une fonction : une plage s'étale, une valeur reste seule.
    const args = (): Valeur[][] => {
      prendre("(");
      const res: Valeur[][] = [];
      if (voir()?.t === "op" && voir()!.v === ")") { k++; return res; }
      for (;;) {
        const a = voir(), b = j[k + 1], c = j[k + 2];
        if (a?.t === "ref" && b?.t === "op" && b.v === ":" && c?.t === "ref") { k += 3; res.push(plage(a.v, c.v)); }
        else res.push([comparaison()]);
        const s = prendre();
        if (s.t === "op" && s.v === ")") return res;
        if (!(s.t === "op" && (s.v === ";" || s.v === ","))) throw new ErreurFormule("#ERREUR");
      }
    };

    const appel = (nom: string): Valeur => {
      const a = args();
      const nombres = () => a.flat().filter((v) => typeof v === "number" || (typeof v === "string" && nombreDe(v) !== null)).map(num);
      switch (nom) {
        case "SOMME": return nombres().reduce((s, x) => s + x, 0);
        case "MOYENNE": { const n = nombres(); if (!n.length) throw new ErreurFormule("#DIV/0"); return n.reduce((s, x) => s + x, 0) / n.length; }
        case "MIN": { const n = nombres(); return n.length ? Math.min(...n) : 0; }
        case "MAX": { const n = nombres(); return n.length ? Math.max(...n) : 0; }
        case "NB": return nombres().length;
        case "ABS": return Math.abs(num(a[0]?.[0] ?? 0));
        case "ARRONDI": { const x = num(a[0]?.[0] ?? 0), d = Math.trunc(num(a[1]?.[0] ?? 0)), f = 10 ** d; return Math.round(x * f) / f; }
        case "SI": {
          const cond = a[0]?.[0];
          const vrai = typeof cond === "boolean" ? cond : num(cond ?? 0) !== 0;
          return (vrai ? a[1]?.[0] : a[2]?.[0]) ?? (vrai ? true : false);
        }
        default: throw new ErreurFormule("#NOM");
      }
    };

    const atome = (): Valeur => {
      const x = prendre();
      if (x.t === "nb") return x.v;
      if (x.t === "txt") return x.v;
      if (x.t === "ref") { const p = celluleDe(x.v)!; return valeurCellule(p.c, p.l); }
      if (x.t === "id") {
        if (x.v === "VRAI") return true;
        if (x.v === "FAUX") return false;
        if (!(FONCTIONS_TABLEUR as readonly string[]).includes(x.v)) throw new ErreurFormule("#NOM");
        return appel(x.v);
      }
      if (x.v === "(") { const v = comparaison(); prendre(")"); return v; }
      if (x.v === "-") return -num(puissance());
      if (x.v === "+") return num(puissance());
      throw new ErreurFormule("#ERREUR");
    };
    const puissance = (): Valeur => { let v = atome(); while (voir()?.t === "op" && voir()!.v === "^") { k++; v = num(v) ** num(atome()); } return v; };
    const produit = (): Valeur => {
      let v = puissance();
      while (voir()?.t === "op" && (voir()!.v === "*" || voir()!.v === "/")) {
        const op = prendre().v as string, d = num(puissance());
        if (op === "/" && d === 0) throw new ErreurFormule("#DIV/0");
        v = op === "*" ? num(v) * d : num(v) / d;
      }
      return v;
    };
    const somme = (): Valeur => {
      let v = produit();
      while (voir()?.t === "op" && ["+", "-", "&"].includes(voir()!.v as string)) {
        const op = prendre().v;
        const d = produit();
        v = op === "&" ? `${typeof v === "number" ? formaterNombre(v) : String(v)}${typeof d === "number" ? formaterNombre(d) : String(d)}` : op === "+" ? num(v) + num(d) : num(v) - num(d);
      }
      return v;
    };
    function comparaison(): Valeur {
      const v = somme();
      const o = voir();
      if (o?.t === "op" && ["<", ">", "<=", ">=", "=", "<>"].includes(o.v)) {
        k++;
        const d = somme();
        const [x, y] = typeof v === "string" || typeof d === "string" ? [String(v), String(d)] : [num(v), num(d)];
        switch (o.v) { case "<": return x < y; case ">": return x > y; case "<=": return x <= y; case ">=": return x >= y; case "=": return x === y; default: return x !== y; }
      }
      return v;
    }

    const v = comparaison();
    if (k !== j.length) throw new ErreurFormule("#ERREUR");
    return v;
  }

  return grille.map((ligne, l) => ligne.map((brut, c) => {
    if (!brut.trim().startsWith("=")) return brut;
    try {
      const v = valeurCellule(c, l);
      return typeof v === "number" ? formaterNombre(v) : typeof v === "boolean" ? (v ? "VRAI" : "FAUX") : v;
    } catch (e) { return e instanceof ErreurFormule ? e.code : "#ERREUR"; }
  }));
}

export const estFormule = (s: string) => s.trim().startsWith("=") && s.trim().length > 1;
