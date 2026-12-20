import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import { cartesDe, similarite, texteATrous } from "@grio/core";
import { annoncer } from "../composants/Annonce";

/** Un surlignage du document : plage ProseMirror et texte. */
export type Surlignage = { de: number; a: number; texte: string };

const LEAF = "\ufffc";

/** Surlignages (plages contiguës de la marque `highlight`) du document. */
export function surlignagesDoc(ed: Editor): Surlignage[] {
  const res: Surlignage[] = [];
  ed.state.doc.descendants((n, pos) => {
    if (!n.isText || !n.marks.some((m) => m.type.name === "highlight")) return;
    const der = res[res.length - 1];
    if (der && der.a === pos) { der.a = pos + n.nodeSize; der.texte += n.text ?? ""; }
    else res.push({ de: pos, a: pos + n.nodeSize, texte: n.text ?? "" });
  });
  return res.filter((s) => s.texte.trim());
}

/** Surlignage sous la position `pos`, s'il y en a un. */
export function surlignageEn(ed: Editor, pos: number): Surlignage | undefined {
  return surlignagesDoc(ed).find((s) => pos >= s.de && pos <= s.a);
}

/**
 * Question déjà tirée de ce surlignage : une carte de la note dont la réponse le contient,
 * ou lui ressemble (≥ 0,6). Tient aux retouches du surligné ou de la carte (ADR 0024).
 */
export function questionDe(markdown: string, s: string): string | undefined {
  const t = s.trim().toLowerCase();
  return cartesDe({ id: "n", texte: markdown }).find((c) => {
    const r = c.reponse.trim().toLowerCase();
    return r && (r.includes(t) || similarite(r, t) >= 0.6);
  })?.question;
}

/** Ligne « texte à trous » du surlignage, ou null (trou trop grand, vide). */
export function trouPour(ed: Editor, s: Surlignage): string | null {
  const $de = ed.state.doc.resolve(s.de);
  const debut = $de.start(), fin = $de.end();
  const texte = ed.state.doc.textBetween(debut, fin, undefined, LEAF);
  const ligne = texteATrous(texte, s.de - debut, s.a - debut);
  return ligne && ligne.replaceAll(LEAF, "").replace(/\s{2,}/g, " ");
}

/** « Je formule la question » : ligne « ? » au-dessus du paragraphe, qui devient la réponse. Un seul Ctrl Z. */
export function formuler(ed: Editor, s: Surlignage) {
  const $de = ed.state.doc.resolve(s.de);
  const bloc = $de.before($de.depth);
  ed.chain().focus()
    .insertContentAt(bloc, { type: "paragraph", content: [{ type: "text", text: "? " }] })
    .setTextSelection(bloc + 3)
    .run();
}

/** « Texte à trous » : la carte s'ajoute sous le paragraphe. Un seul Ctrl Z. */
export function trous(ed: Editor, s: Surlignage): boolean {
  const ligne = trouPour(ed, s);
  if (!ligne) { annoncer("Le surligné couvre presque toute la phrase : formule plutôt la question."); return false; }
  const $de = ed.state.doc.resolve(s.de);
  ed.chain().insertContentAt($de.after($de.depth), { type: "paragraph", content: [{ type: "text", text: ligne }] }).run();
  annoncer("Question ajoutée sous le paragraphe. Ctrl Z pour l'enlever.");
  return true;
}

/** Amène la carte `question` à l'écran et y place le curseur. */
export function voirQuestion(ed: Editor, question: string) {
  let cible = -1;
  ed.state.doc.descendants((n, pos) => {
    if (cible >= 0 || !n.isTextblock) return cible < 0;
    const t = n.textContent.trim();
    if (t.startsWith("?") && t.includes(question.slice(0, 40))) cible = pos + 1;
    return false;
  });
  if (cible < 0) return;
  ed.chain().focus().setTextSelection(cible).scrollIntoView().run();
}

/**
 * Bulle « En faire une question », ouverte au clic ou au tap dans un surlignage (jamais au survol).
 * « Je formule » d'abord (effet de génération) ; « Texte à trous » à côté.
 */
export function BulleSurlignage({ ed, s, fermer }: { ed: Editor; s: Surlignage; fermer: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const existante = questionDe(ed.getMarkdown(), s.texte);
  const trou = existante ? null : trouPour(ed, s);
  useLayoutEffect(() => {
    const c = ed.view.coordsAtPos(s.a);
    const l = ref.current?.offsetWidth ?? 280;
    setPos({ x: Math.max(8, Math.min(c.left - l / 2, window.innerWidth - l - 8)), y: c.bottom + 8 });
  }, [ed, s]);
  useEffect(() => {
    const dehors = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) fermer(); };
    const echap = (e: KeyboardEvent) => { if (e.key === "Escape") fermer(); };
    document.addEventListener("pointerdown", dehors);
    document.addEventListener("keydown", echap);
    return () => { document.removeEventListener("pointerdown", dehors); document.removeEventListener("keydown", echap); };
  }, [fermer]);
  return (
    <div ref={ref} className="bulle-surlignage" role="dialog" aria-label="En faire une question" style={{ left: pos.x, top: pos.y }}>
      {existante ? (
        <>
          <span className="t3">Question déjà tirée de ce passage</span>
          <button className="btn" onClick={() => { voirQuestion(ed, existante); fermer(); }}>Voir la question</button>
        </>
      ) : (
        <>
          <span className="t3">En faire une question</span>
          <div className="actions">
            <button className="btn principal" onClick={() => { formuler(ed, s); fermer(); }}>Je formule la question</button>
            <button className="btn" disabled={!trou} title={trou ? trou : "Le surligné couvre presque toute la phrase"} onClick={() => { trous(ed, s); fermer(); }}>Texte à trous</button>
          </div>
        </>
      )}
      <button className="btn discret" onClick={() => { ed.chain().focus().setTextSelection({ from: s.de, to: s.a }).unsetHighlight().run(); fermer(); }}>Enlever le surlignage</button>
    </div>
  );
}

/** Surlignages de la note, à transformer après le cours : un bouton par ligne, sans action groupée. */
export function ListeSurlignages({ ed, version }: { ed: Editor; version: number }) {
  void version;
  const liste = surlignagesDoc(ed);
  if (!liste.length) return null;
  const md = ed.getMarkdown();
  const restants = liste.filter((s) => !questionDe(md, s.texte)).length;
  return (
    <section className="bloc liste-surlignages" aria-label="Surlignages de cette note">
      <span className="etiquette">Surlignages · {restants ? `${restants} sans question` : "tous en question"}</span>
      <div className="lignes">
        {liste.map((s, i) => {
          const q = questionDe(md, s.texte);
          return (
            <div key={`${s.de}-${i}`} className="ligne">
              <span className="extrait"><mark>{s.texte.length > 120 ? `${s.texte.slice(0, 119)}…` : s.texte}</mark></span>
              {q
                ? <button className="btn discret" onClick={() => voirQuestion(ed, q)}>Voir la question</button>
                : <span className="actions">
                    <button className="btn discret" onClick={() => formuler(ed, s)}>Je formule</button>
                    <button className="btn discret" disabled={!trouPour(ed, s)} onClick={() => trous(ed, s)}>Texte à trous</button>
                  </span>}
            </div>
          );
        })}
      </div>
    </section>
  );
}
