/**
 * Formules et tableaux dans l'éditeur (J18, ADR 0015).
 * - `$…$` et `$$…$$` gardés tels quels dans le Markdown, rendus par KaTeX (`katex.render`,
 *   jamais de HTML injecté), avec des options sûres : pas de \href, taille et macros limitées.
 * - Repérage strict des `$` (règle de Pandoc, `@grio/core`) : « 5 $ et 10 $ » reste du texte.
 */
import { Extension, InputRule } from "@tiptap/core";
import { BlockMath, InlineMath } from "@tiptap/extension-mathematics";
import { TableKit } from "@tiptap/extension-table";
import type { KatexOptions } from "katex";
import { blocFormule, formuleEnFin, formuleEnTete } from "@grio/core";

export const OPTIONS_KATEX: KatexOptions = {
  throwOnError: false, trust: false, strict: "ignore", maxSize: 20, maxExpand: 500, output: "htmlAndMathml",
  errorColor: "currentColor",
};

export interface OuvrirFormule { (f: { latex: string; bloc: boolean; pos: number | null }): void }

export const FormuleEnLigne = InlineMath.extend({
  markdownTokenizer: {
    name: "inlineMath",
    level: "inline",
    start: (src: string) => {
      // Premier « $ » qui ouvre vraiment une formule (sinon le texte reste du texte).
      for (let i = src.indexOf("$"); i >= 0; i = src.indexOf("$", i + 1)) if (src[i - 1] !== "\\" && formuleEnTete(src.slice(i))) return i;
      return -1;
    },
    tokenize: (src: string) => {
      const f = formuleEnTete(src);
      return f ? { type: "inlineMath", raw: f.raw, latex: f.latex } : undefined;
    },
  },
  addInputRules() {
    return [new InputRule({
      find: (texte: string) => {
        const f = formuleEnFin(texte);
        return f ? { index: f.index, text: f.raw, data: { latex: f.latex } } : null;
      },
      handler: ({ state, range, match }) => {
        const latex = (match as { data?: { latex?: string } }).data?.latex;
        if (typeof latex !== "string") return null;
        state.tr.replaceWith(range.from, range.to, this.type.create({ latex }));
      },
    })];
  },
});

export const FormuleBloc = BlockMath.extend({
  markdownTokenizer: {
    name: "blockMath",
    level: "block",
    start: (src: string) => src.indexOf("$$"),
    tokenize: (src: string) => {
      const f = blocFormule(src);
      return f ? { type: "blockMath", raw: f.raw, latex: f.latex } : undefined;
    },
  },
});

/**
 * Un texte qui contient « $x$ » sans être une formule (il a été écrit « \$x$ ») doit être réécrit
 * avec son échappement, sinon il deviendrait une formule au prochain chargement.
 * On greffe ce cas sur l'échappement Markdown de TipTap (qui ne connaît pas `$`).
 */
export function proteger(editor: { markdown?: unknown }) {
  const mm = editor.markdown as { escapeMarkdownSyntax?: (t: string) => string; __grio?: boolean } | undefined;
  if (!mm?.escapeMarkdownSyntax || mm.__grio) return;
  const origine = mm.escapeMarkdownSyntax.bind(mm);
  mm.escapeMarkdownSyntax = (texte: string) => {
    let marque = "";
    for (let k = 0; k < texte.length; k++) marque += texte[k] === "$" && formuleEnTete(texte.slice(k)) ? "\u0001" : texte[k];
    return origine(marque).replace(/\u0001/g, "\\$");
  };
  mm.__grio = true;
}

/** Dans un tableau, Entrée passe à la cellule suivante au lieu d'ouvrir une ligne (le Markdown n'en a pas). */
const EntreeTableau = Extension.create({
  name: "entreeTableau",
  addKeyboardShortcuts() {
    return {
      Enter: ({ editor }) => editor.isActive("table") ? (editor.commands.goToNextCell() || true) : false,
    };
  },
});

export function extensionsFormules(ouvrir: OuvrirFormule) {
  // Ctrl M (la touche Ctrl aussi sur Mac, où Cmd M réduit la fenêtre) : nouvelle formule.
  const Raccourci = Extension.create({
    name: "raccourciFormule",
    addKeyboardShortcuts() {
      return {
        "Ctrl-m": ({ editor }) => {
          const { from, to } = editor.state.selection;
          ouvrir({ latex: editor.state.doc.textBetween(from, to, " "), bloc: false, pos: null });
          return true;
        },
      };
    },
  });
  return [
    Raccourci,
    FormuleEnLigne.configure({ katexOptions: OPTIONS_KATEX, onClick: (node, pos) => ouvrir({ latex: node.attrs.latex as string, bloc: false, pos }) }),
    FormuleBloc.configure({ katexOptions: { ...OPTIONS_KATEX, displayMode: true }, onClick: (node, pos) => ouvrir({ latex: node.attrs.latex as string, bloc: true, pos }) }),
    TableKit.configure({ table: { resizable: false } }),
    EntreeTableau,
  ];
}
