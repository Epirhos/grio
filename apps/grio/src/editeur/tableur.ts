/**
 * Formules dans les tableaux des notes (J46, ADR 0043). La cellule garde le texte « =SOMME(B2:B4) »
 * (lisible dans le fichier Markdown) ; à l'écran, une décoration montre le résultat,
 * sauf dans la cellule où se trouve le curseur, pour pouvoir modifier la formule.
 */
import { Extension } from "@tiptap/core";
import { Plugin, PluginKey, type EditorState } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { estFormule, evaluerGrille } from "@grio/core";

const cle = new PluginKey<DecorationSet>("formulesTableau");

function decorations(etat: EditorState): DecorationSet {
  const deco: Decoration[] = [];
  const { from } = etat.selection;
  etat.doc.descendants((table, posTable) => {
    if (table.type.name !== "table") return true;
    const grille: string[][] = [];
    const positions: Array<Array<{ pos: number; taille: number }>> = [];
    table.forEach((ligne, offLigne) => {
      const g: string[] = [], p: Array<{ pos: number; taille: number }> = [];
      ligne.forEach((cellule, offCellule) => { g.push(cellule.textContent); p.push({ pos: posTable + 1 + offLigne + 1 + offCellule, taille: cellule.nodeSize }); });
      grille.push(g); positions.push(p);
    });
    if (!grille.some((l) => l.some(estFormule))) return false;
    const res = evaluerGrille(grille);
    grille.forEach((l, i) => l.forEach((brut, j) => {
      if (!estFormule(brut)) return;
      const { pos, taille } = positions[i]![j]!;
      if (from > pos && from < pos + taille) return; // la formule reste visible pendant qu'on l'écrit
      const v = res[i]![j]!;
      deco.push(Decoration.node(pos, pos + taille, { class: `cellule-formule${v.startsWith("#") ? " erreur" : ""}`, "data-resultat": v, title: brut.trim() }));
    }));
    return false;
  });
  return DecorationSet.create(etat.doc, deco);
}

export const FormulesTableau = Extension.create({
  name: "formulesTableau",
  addProseMirrorPlugins() {
    return [new Plugin({
      key: cle,
      state: {
        init: (_, etat) => decorations(etat),
        apply: (tr, avant, _ancien, etat) => (tr.docChanged || tr.selectionSet ? decorations(etat) : avant.map(tr.mapping, tr.doc)),
      },
      props: { decorations: (etat) => cle.getState(etat) },
    })];
  },
});

/** Référence (« B3 ») de la cellule où se trouve le curseur, pour l'aide de la barre du tableau. */
export function celluleCourante(etat: EditorState): string | null {
  const $p = etat.selection.$from;
  for (let d = $p.depth; d > 1; d--) {
    const n = $p.node(d);
    if (n.type.name === "tableCell" || n.type.name === "tableHeader") {
      const col = $p.index(d - 1), ligne = $p.index(d - 2);
      return `${String.fromCharCode(65 + (col % 26))}${ligne + 1}`;
    }
  }
  return null;
}
