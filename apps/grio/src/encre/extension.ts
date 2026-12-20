/**
 * Bloc d'encre (J13, ADR 0011) : un bloc de code clôturé « grio-encre » rendu par une vue dédiée.
 * Le Markdown de la note reste celui de TipTap (aucun sérialiseur à maintenir).
 */
import { CodeBlock } from "@tiptap/extension-code-block";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { NodeSelection, Plugin, PluginKey } from "@tiptap/pm/state";
import type { Node as PmNode } from "@tiptap/pm/model";
import { VueBlocEncre } from "./VueBlocEncre";

export const LANGUE_ENCRE = "grio-encre";
export const estEncre = (n: PmNode) => n.type.name === "codeBlock" && n.attrs.language === LANGUE_ENCRE;

const vueEncre = ReactNodeViewRenderer(VueBlocEncre, {
  // Le bloc gère lui-même pointeurs et clavier : ProseMirror ne vole ni la sélection ni le défilement.
  stopEvent: () => true,
  ignoreMutation: () => true,
  className: "noeud-encre",
});

export const CodeEtEncre = CodeBlock.extend({
  addNodeView() {
    return (props) => {
      if (estEncre(props.node)) return vueEncre(props);
      // Bloc de code ordinaire : rendu standard.
      const pre = document.createElement("pre");
      const code = document.createElement("code");
      if (props.node.attrs.language) code.className = `language-${props.node.attrs.language}`;
      pre.append(code);
      return { dom: pre, contentDOM: code, update: (n: PmNode) => n.type.name === "codeBlock" && !estEncre(n) && n.attrs.language === props.node.attrs.language };
    };
  },
  addProseMirrorPlugins() {
    return [
      ...(this.parent?.() ?? []),
      // Le curseur n'entre jamais dans le JSON d'un bloc d'encre : le bloc est sélectionné en entier
      // (Suppr / Retour arrière le suppriment d'un coup, comme une image).
      new Plugin({
        key: new PluginKey("selectionEncre"),
        appendTransaction: (_trs, _avant, etat) => {
          const { selection } = etat;
          if (selection instanceof NodeSelection) return null;
          const $p = selection.$from;
          for (let d = $p.depth; d > 0; d--) {
            if (estEncre($p.node(d))) return etat.tr.setSelection(NodeSelection.create(etat.doc, $p.before(d)));
          }
          return null;
        },
      }),
    ];
  },
});
