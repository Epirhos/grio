/**
 * Lexique vivant dans l'éditeur (J12, N5) : chaque terme défini ailleurs est souligné en
 * pointillé. Décorations seulement : le Markdown de la note n'est jamais modifié.
 */
import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import type { Node as PmNode } from "@tiptap/pm/model";
import { occurrences } from "@grio/core";

export const cleTermes = new PluginKey<DecorationSet>("termesLexique");

function decorer(doc: PmNode, cles: string[]): DecorationSet {
  if (!cles.length) return DecorationSet.empty;
  const decos: Decoration[] = [];
  doc.descendants((node, pos) => {
    if (node.type.name === "codeBlock") return false;
    if (!node.isTextblock) return true;
    // Texte du bloc, en gardant les positions (un nœud non texte compte pour 1).
    const texte = node.textBetween(0, node.content.size, undefined, "\ufffc");
    if (texte.trimStart().startsWith("?") || texte.includes(":=")) return false; // cartes et définitions : pas de soulignement
    for (const o of occurrences(texte, cles)) {
      decos.push(Decoration.inline(pos + 1 + o.debut, pos + 1 + o.fin, { class: "terme", "data-cle": o.cle }));
    }
    return false;
  });
  return DecorationSet.create(doc, decos);
}

export const TermesLexique = Extension.create<{ cles: () => string[] }>({
  name: "termesLexique",
  addOptions: () => ({ cles: () => [] }),
  addProseMirrorPlugins() {
    const cles = this.options.cles;
    return [new Plugin<DecorationSet>({
      key: cleTermes,
      state: {
        init: (_, { doc }) => decorer(doc, cles()),
        // Recalcul seulement quand la note change ou quand le lexique change (méta).
        apply: (tr, ancien) => (tr.docChanged || tr.getMeta(cleTermes) ? decorer(tr.doc, cles()) : ancien),
      },
      props: { decorations: (state) => cleTermes.getState(state) },
    })];
  },
});
