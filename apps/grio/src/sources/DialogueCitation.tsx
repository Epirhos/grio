/**
 * Citer un passage (S2) : aperçu modifiable, puis insertion dans la note.
 * Les métadonnées viennent de la page : non vérifiées, donc modifiables avant d'insérer.
 */
import { useState } from "react";
import { citation, citationLongue, LONGUEUR_MAX_EXTRAIT, type Extrait } from "@grio/core";
import { dateLocale } from "../donnees/temps";
import { choisirFormat, formatCitation } from "./etat";

/** Aperçu lisible : liens réduits à leur libellé, échappements et italiques retirés. */
const lisible = (l: string) => l.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/<https?:[^>]*>/g, "").replace(/\\(.)/g, "$1").replace(/\*([^*]+)\*/g, "$1").trim();

export function DialogueCitation({ extrait, peutInserer, inserer, fermer }: {
  extrait: Extrait; peutInserer: boolean; inserer: (markdown: string) => void; fermer: () => void;
}) {
  // Site absent de la page : son nom de domaine, sans « www. » (l'élève peut le corriger).
  const [e, setE] = useState<Extrait>(() => {
    if (extrait.site) return extrait;
    try { const h = new URL(extrait.url).hostname.replace(/^www\./, ""); return h ? { ...extrait, site: h } : extrait; } catch { return extrait; }
  });
  const [format, setFormat] = useState(formatCitation);
  const md = citation({ ...e, texte: e.texte.trim() || "…" }, dateLocale(), format);
  const poser = (k: "titre" | "auteur" | "site" | "date", v: string) => {
    const n = { ...e };
    if (v.trim()) n[k] = v; else delete n[k];
    setE(n);
  };
  const champ = (k: "titre" | "auteur" | "site", libelle: string) => (
    <label className="champ"><span className="t3">{libelle}</span>
      <input value={e[k] ?? ""} maxLength={300} onChange={(x) => poser(k, x.target.value)} />
    </label>
  );
  return (
    <div className="voile" onMouseDown={(x) => { if (x.target === x.currentTarget) fermer(); }}>
      <div className="dialogue dialogue-citation" role="dialog" aria-label="Citer ce passage">
        <h2>Citer ce passage</h2>
        <textarea value={e.texte} maxLength={LONGUEUR_MAX_EXTRAIT} rows={5} aria-label="Passage cité"
          onChange={(x) => setE({ ...e, texte: x.target.value })} />
        {citationLongue(e.texte) && (
          <p className="message-calme">Citation longue ({e.texte.length} caractères) : garde l'essentiel et reformule le reste avec tes mots. Une citation courte se retient mieux et respecte le droit d'auteur.</p>
        )}
        <div className="grille-citation">
          {champ("titre", "Titre")}
          {champ("auteur", "Auteur")}
          {champ("site", "Site")}
          <label className="champ"><span className="t3">Publié le</span>
            <input type="date" value={e.date ?? ""} onChange={(x) => poser("date", x.target.value)} />
          </label>
        </div>
        <p className="t3">Ces informations viennent de la page : vérifie-les. La date de consultation est ajoutée automatiquement.</p>
        <div className="segments petit" role="radiogroup" aria-label="Format de la source">
          <button role="radio" aria-checked={format === "simple"} onClick={() => { setFormat("simple"); choisirFormat("simple"); }}>Simple</button>
          <button role="radio" aria-checked={format === "apa"} onClick={() => { setFormat("apa"); choisirFormat("apa"); }}>APA</button>
        </div>
        <blockquote className="apercu-citation" aria-label="Aperçu">
          {md.split("\n").filter((l) => l.startsWith("> ") && l.length > 2).map((l, i) => (
            <p key={i} className={l.startsWith("> — ") ? "t3" : undefined}>{lisible(l.slice(2))}</p>
          ))}
        </blockquote>
        <div className="actions" style={{ justifyContent: "flex-end" }}>
          <button className="btn discret" onClick={fermer}>Annuler</button>
          {peutInserer
            ? <button className="btn principal" disabled={!e.texte.trim()} onClick={() => inserer(md)}>Insérer dans la note</button>
            : <button className="btn principal" disabled={!e.texte.trim()} onClick={() => { void navigator.clipboard.writeText(md); fermer(); }}>Copier la citation</button>}
        </div>
      </div>
    </div>
  );
}
