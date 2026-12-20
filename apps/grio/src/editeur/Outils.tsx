/**
 * Outils de l'éditeur (J46, ADR 0043) : boutons-icônes groupés avec infobulle, et barre flottante du tableau
 * posée juste au-dessus du tableau en cours (elle suit le tableau, sans pousser le texte).
 */
import { useLayoutEffect, useState, type ReactNode } from "react";
import type { Editor } from "@tiptap/react";
import { useEditorState } from "@tiptap/react";
import { LANGUE_GRAPHIQUE } from "./Graphique";
import { celluleCourante } from "./tableur";
import { ChartColumn, BetweenHorizontalEnd, BetweenHorizontalStart, BetweenVerticalEnd, BetweenVerticalStart, PanelTop, TableCellsMerge, TableColumnsSplit, TableRowsSplit, Trash } from "lucide-react";

/** Insère un bloc graphique : après le tableau courant (lié à lui), sinon au curseur avec un exemple. */
export function insererGraphique(ed: Editor, depuisTableau = false) {
  const $p = ed.state.selection.$from;
  let finTableau: number | null = null;
  for (let d = $p.depth; d > 0; d--) if ($p.node(d).type.name === "table") { finTableau = $p.after(d); break; }
  const texte = depuisTableau || finTableau !== null ? "type: barres\nsource: tableau" : "type: barres\ntitre: Mon temps de travail\nLundi: 2\nMardi: 1,5\nMercredi: 3";
  const bloc = { type: "codeBlock", attrs: { language: LANGUE_GRAPHIQUE }, content: [{ type: "text", text: texte }] };
  if (finTableau !== null) ed.chain().focus().insertContentAt(finTableau, bloc).run();
  else ed.chain().focus().insertContent(bloc).run();
}

export function Outil({ tip, touches, actif, faire, desactive, libelle, children }: {
  tip: string; touches?: string; actif?: boolean; faire: () => void; desactive?: boolean; libelle?: string; children: ReactNode;
}) {
  return (
    <button type="button" className={`outil${libelle ? " avec-libelle" : ""}`} onMouseDown={(e) => e.preventDefault()} onClick={faire} disabled={desactive}
      aria-label={tip.split(" : ")[0]!.split(" (")[0]} {...(actif !== undefined ? { "aria-pressed": actif } : {})} data-tip={tip} {...(touches ? { "data-touches": touches } : {})}>
      {children}{libelle && <span>{libelle}</span>}
    </button>
  );
}

export function BarreTableau({ ed }: { ed: Editor }) {
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  useLayoutEffect(() => {
    const placer = () => {
      try {
        const { node } = ed.view.domAtPos(ed.state.selection.from);
        const el = (node instanceof Element ? node : node.parentElement)?.closest("table");
        if (!el) { setPos(null); return; }
        const r = el.getBoundingClientRect();
        // Au-dessus du tableau ; s'il est trop haut (sous la barre d'outils), juste sous son bord haut.
        setPos({ left: Math.max(8, r.left), top: r.top > 110 ? r.top - 44 : Math.max(r.top + 4, 64) });
      } catch { setPos(null); }
    };
    placer();
    ed.on("selectionUpdate", placer);
    ed.on("update", placer);
    window.addEventListener("scroll", placer, true);
    window.addEventListener("resize", placer);
    return () => { ed.off("selectionUpdate", placer); ed.off("update", placer); window.removeEventListener("scroll", placer, true); window.removeEventListener("resize", placer); };
  }, [ed]);
  const cellule = useEditorState({ editor: ed, selector: ({ editor: e }) => celluleCourante(e.state) });
  if (!pos) return null;
  const c = () => ed.chain().focus();
  return (
    <div className="barre-tableau" role="toolbar" aria-label="Tableau" style={pos}>
      {cellule && <span className="cellule-ref" data-tip="Tape = pour calculer : =SOMME(B2:B4), MOYENNE, MIN, MAX, NB, SI, ARRONDI">{cellule}</span>}
      <Outil tip="Ligne au-dessus" faire={() => c().addRowBefore().run()}><BetweenHorizontalStart className="ico" /></Outil>
      <Outil tip="Ligne en dessous" faire={() => c().addRowAfter().run()}><BetweenHorizontalEnd className="ico" /></Outil>
      <Outil tip="Colonne à gauche" faire={() => c().addColumnBefore().run()}><BetweenVerticalStart className="ico" /></Outil>
      <Outil tip="Colonne à droite" faire={() => c().addColumnAfter().run()}><BetweenVerticalEnd className="ico" /></Outil>
      <span className="separateur-outils" aria-hidden="true" />
      <Outil tip="Supprimer la ligne" faire={() => c().deleteRow().run()}><TableRowsSplit className="ico" /></Outil>
      <Outil tip="Supprimer la colonne" faire={() => c().deleteColumn().run()}><TableColumnsSplit className="ico" /></Outil>
      <Outil tip="Ligne d'en-tête" actif={ed.isActive("tableHeader")} faire={() => c().toggleHeaderRow().run()}><PanelTop className="ico" /></Outil>
      <Outil tip="Fusionner ou séparer les cellules sélectionnées" faire={() => c().mergeOrSplit().run()}><TableCellsMerge className="ico" /></Outil>
      <span className="separateur-outils" aria-hidden="true" />
      <Outil tip="Graphique de ce tableau (suivi en direct)" libelle="Graphique" faire={() => insererGraphique(ed, true)}><ChartColumn className="ico" /></Outil>
      <span className="separateur-outils" aria-hidden="true" />
      <Outil tip="Supprimer le tableau" faire={() => c().deleteTable().run()}><Trash className="ico" /></Outil>
    </div>
  );
}
