/**
 * Saisie d'une formule (J18) : code LaTeX à gauche, résultat en direct, aides pour lycéens.
 * Le rendu passe par `katex.render` dans un nœud du DOM (pas de HTML injecté).
 */
import { useEffect, useRef, useState } from "react";
import katex from "katex";
import { OPTIONS_KATEX } from "./extension";

const AIDES: Array<[string, string, string]> = [
  ["a/b", "\\frac{a}{b}", "Fraction"], ["√", "\\sqrt{x}", "Racine"], ["xⁿ", "x^{n}", "Puissance"], ["xᵢ", "x_{i}", "Indice"],
  ["3,5", "3{,}5", "Virgule décimale"], ["ℝ", "\\mathbb{R}", "Ensemble des réels"], ["vec u", "\\vec{u}", "Vecteur"], ["vec AB", "\\overrightarrow{AB}", "Vecteur AB"],
  ["[a;b]", "[a\\,;b]", "Intervalle"], ["∑", "\\sum_{k=1}^{n}", "Somme"], ["∫", "\\int_{a}^{b}", "Intégrale"], ["lim", "\\lim_{x \\to 0}", "Limite"],
  ["→", "\\to", "Tend vers"], ["⇒", "\\Rightarrow", "Implique"], ["≤", "\\leq", "Inférieur ou égal"], ["≥", "\\geq", "Supérieur ou égal"],
  ["≠", "\\neq", "Différent"], ["∞", "\\infty", "Infini"], ["α", "\\alpha", "alpha"], ["π", "\\pi", "pi"], ["θ", "\\theta", "thêta"], ["Δ", "\\Delta", "Delta"],
];

export function EditeurFormule({ initiale, bloc: blocInitial, valider, supprimer, fermer }: {
  initiale: string; bloc: boolean; valider: (latex: string, bloc: boolean) => void; supprimer?: () => void; fermer: () => void;
}) {
  const [latex, setLatex] = useState(initiale);
  const [bloc, setBloc] = useState(blocInitial);
  const apercu = useRef<HTMLDivElement>(null);
  const champ = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!apercu.current) return;
    if (!latex.trim()) { apercu.current.textContent = "Le résultat s'affiche ici."; return; }
    katex.render(latex, apercu.current, { ...OPTIONS_KATEX, displayMode: bloc });
  }, [latex, bloc]);

  const inserer = (code: string) => {
    const t = champ.current;
    if (!t) return;
    const a = t.selectionStart, b = t.selectionEnd;
    const suite = latex.slice(0, a) + code + latex.slice(b);
    setLatex(suite);
    requestAnimationFrame(() => { t.focus(); t.setSelectionRange(a + code.length, a + code.length); });
  };

  return (
    <div className="voile" onClick={(e) => { if (e.target === e.currentTarget) fermer(); }}>
      <form className="dialogue editeur-formule" role="dialog" aria-label="Formule" onSubmit={(e) => { e.preventDefault(); if (latex.trim()) valider(latex.trim(), bloc); }}>
        <h2>Formule</h2>
        <div className="apercu-formule" ref={apercu} aria-live="polite" />
        <textarea ref={champ} value={latex} autoFocus spellCheck={false} autoCapitalize="off" autoCorrect="off" rows={2}
          aria-label="Code de la formule (LaTeX)" placeholder="\frac{1}{2} x^2"
          onChange={(e) => setLatex(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} />
        <div className="aides-formule" role="group" aria-label="Insérer">
          {AIDES.map(([etiquette, code, nom]) => (
            <button key={code} type="button" title={`${nom} : ${code}`} aria-label={nom} onClick={() => inserer(code)}>{etiquette}</button>
          ))}
        </div>
        <label className="interrupteur"><input type="checkbox" checked={bloc} onChange={(e) => setBloc(e.target.checked)} />Sur sa propre ligne, centrée</label>
        <div className="actions" style={{ marginTop: 0, justifyContent: "space-between" }}>
          <span>{supprimer && <button type="button" className="btn discret" onClick={supprimer}>Supprimer</button>}</span>
          <span style={{ display: "flex", gap: 8 }}>
            <button type="button" className="btn discret" onClick={fermer}>Annuler</button>
            <button type="submit" className="btn principal" disabled={!latex.trim()}>Valider</button>
          </span>
        </div>
      </form>
    </div>
  );
}
