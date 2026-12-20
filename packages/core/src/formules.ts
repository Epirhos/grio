/**
 * Formules LaTeX dans les notes (J18, ADR 0015) : repérage pur, sans rendu.
 * Règle de Pandoc pour `$…$` : le `$` ouvrant est suivi d'un non-espace, le `$` fermant
 * est précédé d'un non-espace et n'est pas suivi d'un chiffre ; en plus, pas de ponctuation juste
 * après le `$` ouvrant et pas de `\$` à l'intérieur. Ainsi « 5 $ et 10 $ » reste du texte.
 */

/** Plafond d'une formule : au-delà, c'est presque sûrement du texte (et le rendu serait coûteux). */
export const LONGUEUR_MAX_FORMULE = 2000;

// Renforcée : pas de ponctuation juste après le « $ » ouvrant (« 10 $. ») et pas de « \$ » dedans.
const EN_LIGNE = /^\$(?![\s$.,;:!?])((?:\\[^$]|[^$\\\n])*?)(?<![\s\\])\$(?!\d)/;

/** Formule en ligne au tout début de `src`, ou rien. */
export function formuleEnTete(src: string): { raw: string; latex: string } | null {
  const m = EN_LIGNE.exec(src);
  if (!m || !m[1] || m[1].length > LONGUEUR_MAX_FORMULE) return null;
  return { raw: m[0], latex: m[1] };
}

/** Pendant la frappe : le texte se termine-t-il par une formule `$…$` complète ? */
export function formuleEnFin(texte: string): { index: number; raw: string; latex: string } | null {
  if (!texte.endsWith("$")) return null;
  for (let i = texte.length - 2; i >= 0; i--) {
    if (texte[i] !== "$" || texte[i - 1] === "\\") continue;
    if (texte[i - 1] === "$") return null; // « $$ » : bloc, pas en ligne
    const f = formuleEnTete(texte.slice(i));
    if (f && f.raw.length === texte.length - i) return { index: i, ...f };
    return null;
  }
  return null;
}

/** Bloc `$$…$$` au début de `src` (sur une ou plusieurs lignes). */
export function blocFormule(src: string): { raw: string; latex: string } | null {
  const m = /^\$\$([\s\S]+?)\$\$/.exec(src);
  if (!m || !m[1]!.trim() || m[1]!.length > LONGUEUR_MAX_FORMULE * 5) return null;
  return { raw: m[0], latex: m[1]!.trim() };
}

/**
 * Même longueur, formules remplacées par des espaces fines : les détecteurs (lexique `:=`,
 * cartes `::`) cherchent leurs marqueurs dans le masque puis découpent le texte d'origine.
 */
export function masquerFormules(ligne: string): string {
  let res = "";
  for (let i = 0; i < ligne.length;) {
    if (ligne[i] === "$" && ligne[i - 1] !== "\\") {
      const reste = ligne.slice(i);
      const f = reste.startsWith("$$") ? blocFormule(reste) : formuleEnTete(reste);
      if (f) { res += "\u2009".repeat(f.raw.length); i += f.raw.length; continue; }
    }
    res += ligne[i];
    i++;
  }
  return res;
}
