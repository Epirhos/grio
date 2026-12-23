/**
 * Document joint dans une note (J50, ADR 0047) : un bloc « grio-document » (JSON d'une ligne)
 * rendu en carte. Le fichier reste dans le coffre ; la note garde sa référence.
 * Ordinateur : « Ouvrir à côté » l'affiche dans un onglet de Sources (visionneuse PDF de la vue web).
 */
import { useState } from "react";
import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { invoke } from "@tauri-apps/api/core";
import { AppWindow, FileText, PanelRight, TextQuote, X } from "lucide-react";
import { importerFichier } from "@grio/core";
import { ouvrirDocumentSources, sourcesDisponible, type DocumentJoint } from "../sources/etat";
import { inflater } from "../import/importer";
import { annoncer } from "../composants/Annonce";

export const LANGUE_DOCUMENT = "grio-document";
const EXTS = ["pdf", "docx", "md", "txt"] as const;

export function lireDocument(texte: string): DocumentJoint | null {
  try {
    const d = JSON.parse(texte) as Partial<DocumentJoint>;
    if (typeof d.id !== "string" || !/^[A-Za-z0-9-]{1,64}$/.test(d.id) || !EXTS.includes(d.ext as (typeof EXTS)[number]) || typeof d.nom !== "string") return null;
    return { id: d.id, ext: d.ext!, nom: d.nom.slice(0, 200), ...(typeof d.taille === "number" ? { taille: d.taille } : {}) };
  } catch { return null; }
}
export const blocDocument = (d: DocumentJoint) => ({ type: "codeBlock", attrs: { language: LANGUE_DOCUMENT }, content: [{ type: "text", text: JSON.stringify(d) }] });
const taille = (o?: number) => (!o ? "" : o >= 1048576 ? `${(o / 1048576).toFixed(1).replace(".", ",")} Mo` : `${Math.max(1, Math.round(o / 1024))} Ko`);
const NOMS = { pdf: "PDF", docx: "Word", md: "Markdown", txt: "Texte" } as const;

export function VueDocument({ node, editor, getPos, selected }: NodeViewProps) {
  const d = lireDocument(node.textContent);
  const [lecture, setLecture] = useState(false);
  if (!d) return <NodeViewWrapper className="carte-document invalide" contentEditable={false}><span className="t3">Document illisible</span></NodeViewWrapper>;
  const ordinateur = sourcesDisponible();
  const aCote = ordinateur && d.ext !== "docx";
  const extraire = async () => {
    setLecture(true);
    try {
      const o = new Uint8Array(await invoke<ArrayBuffer>("lire_document", { id: d.id, extension: d.ext }));
      const r = await importerFichier(d.nom, o, inflater);
      if (!r.texte.trim()) { annoncer(r.avertissement ?? "Rien à extraire."); return; }
      const pos = typeof getPos === "function" ? getPos() : undefined;
      if (typeof pos === "number") editor.commands.setTextSelection(pos + node.nodeSize);
      window.dispatchEvent(new CustomEvent("grio:inserer-markdown", { detail: r.texte }));
      annoncer("Texte ajouté sous le document : tu peux le surligner, le lier, en faire des cartes.");
    } catch (e) { annoncer(typeof e === "string" ? e : e instanceof Error ? e.message : "Lecture impossible."); }
    finally { setLecture(false); }
  };
  const retirer = () => { const pos = typeof getPos === "function" ? getPos() : undefined; if (typeof pos === "number") editor.chain().focus().deleteRange({ from: pos, to: pos + node.nodeSize }).run(); };
  return (
    <NodeViewWrapper className={`carte-document${selected ? " choisie" : ""}`} contentEditable={false} data-ext={d.ext}>
      <span className="icone-document" aria-hidden="true"><FileText className="ico" /><b>{NOMS[d.ext]}</b></span>
      <span className="infos-document">
        <b title={d.nom}>{d.nom}</b>
        <span className="t3">{NOMS[d.ext]}{d.taille ? ` · ${taille(d.taille)}` : ""} · dans le coffre</span>
      </span>
      <span className="actions-document">
        {aCote && <button className="btn principal petit" onClick={() => ouvrirDocumentSources(d)} data-tip="Dans un onglet de Sources, à côté de la note"><PanelRight className="ico" />Ouvrir à côté</button>}
        {ordinateur && <button className="btn petit" onClick={() => void invoke("ouvrir_document_systeme", { id: d.id, extension: d.ext }).catch((e) => annoncer(String(e)))} data-tip={d.ext === "docx" ? "Avec Word ou ton traitement de texte" : "Avec l'application du système"}><AppWindow className="ico" />{d.ext === "docx" ? "Ouvrir dans Word" : "Application"}</button>}
        <button className="btn petit discret" disabled={lecture} onClick={() => void extraire()} data-tip="Copier le texte du document dans la note, modifiable"><TextQuote className="ico" />{lecture ? "Lecture…" : "Texte dans la note"}</button>
        <button className="btn icone discret petit" aria-label="Retirer de la note" data-tip="Retirer de la note (le fichier reste dans le coffre)" onClick={retirer}><X className="ico" /></button>
      </span>
    </NodeViewWrapper>
  );
}
