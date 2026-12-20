/**
 * Exporter : deux boutons, un clic (PDF ou Markdown) ; les options sont repliées.
 * Cours : notes privées exclues par défaut, page de garde avec un nom facultatif.
 */
import { useState } from "react";
import { FileDown, FileText } from "lucide-react";
import { titreDeNote } from "@grio/core";
import { useEtat } from "../etat/magasin";
import type { NoteBrouillon } from "../etat/types";
import { annoncer } from "../composants/Annonce";
import { aUnDessin, exporterMarkdown, type OptionsExport } from "./exporter";
import { imprimer } from "./Impression";

/** PDF : impression de la vue web sur ordinateur, service d'impression d'Android ; iOS plus tard. */
const pdfDisponible = () => !/iphone|ipad/i.test(navigator.userAgent);
const CLE_NOM = "grio.export.nom";

export function DialogueExport({ notes: initiales, cours, fermer }: { notes: NoteBrouillon[]; cours?: string; fermer: () => void }) {
  const { etat } = useEtat();
  const [masquer, setMasquer] = useState(false);
  const [privees, setPrivees] = useState(false);
  const [nom, setNom] = useState(() => localStorage.getItem(CLE_NOM) ?? "");
  const nbPrivees = initiales.filter((n) => n.privee).length;
  const notes = cours && !privees ? initiales.filter((n) => !n.privee) : initiales;
  const options: OptionsExport = { masquerReponses: masquer, ...(cours && nom.trim() ? { nom: nom.trim() } : {}) };
  const dessin = notes.length === 1 && !cours && aUnDessin(notes[0]!);

  const pdf = () => {
    if (cours) localStorage.setItem(CLE_NOM, nom.trim());
    imprimer({ notes, toutes: etat.notes, options, ...(cours ? { cours } : {}) });
    fermer();
  };
  const md = async () => {
    if (cours) localStorage.setItem(CLE_NOM, nom.trim());
    try {
      if (await exporterMarkdown(notes, etat.notes, options, cours)) annoncer(dessin ? "Exporté : la note et ses dessins (SVG) dans un zip." : "Exporté.");
      fermer();
    } catch { annoncer("L'export n'a pas pu être écrit. Choisis un autre dossier."); }
  };

  return (
    <div className="voile" onMouseDown={(e) => { if (e.target === e.currentTarget) fermer(); }}>
      <div className="dialogue dialogue-export" role="dialog" aria-label="Exporter">
        <h2>Exporter {cours ? `le cours « ${cours} »` : `« ${titreDeNote(notes[0]!)} »`}</h2>
        {cours && <p className="t3">{notes.length} note{notes.length > 1 ? "s" : ""}{nbPrivees && !privees ? ` (${nbPrivees} privée${nbPrivees > 1 ? "s" : ""} non incluse${nbPrivees > 1 ? "s" : ""})` : ""}</p>}
        <div className="choix-export">
          {pdfDisponible() && (
            <button className="carte-export" onClick={pdf} disabled={!notes.length}>
              <FileDown className="ico" /><strong>PDF</strong><span className="t3">À imprimer ou à rendre. Choisis « Enregistrer en PDF ».</span>
            </button>
          )}
          <button className="carte-export" onClick={() => void md()} disabled={!notes.length}>
            <FileText className="ico" /><strong>Markdown{cours || dessin ? " (.zip)" : ""}</strong>
            <span className="t3">{dessin ? "Avec tes dessins en images SVG." : "S'ouvre dans Obsidian, Typora, Pandoc…"}</span>
          </button>
        </div>
        <details className="options-export">
          <summary className="t3">Options</summary>
          <label className="interrupteur large"><input type="checkbox" checked={masquer} onChange={(e) => setMasquer(e.target.checked)} />
            Masquer les réponses (corrigé à la fin) — pour s'entraîner sur papier</label>
          {cours && <>
            <label className="champ"><span className="t3">Ton nom sur la page de garde (facultatif)</span>
              <input value={nom} maxLength={80} onChange={(e) => setNom(e.target.value)} /></label>
            {nbPrivees > 0 && <label className="interrupteur large"><input type="checkbox" checked={privees} onChange={(e) => setPrivees(e.target.checked)} />
              Inclure les notes privées ({nbPrivees})</label>}
            {privees && <p className="message-calme">Le fichier exporté n'est pas protégé : toute personne qui l'a peut le lire.</p>}
          </>}
          {notes.some((n) => n.sourceWeb) && <p className="message-calme">Contient une page gardée (contenu tiers) : copie pour ton usage personnel, à ne pas diffuser telle quelle.</p>}
        </details>
        <div className="actions" style={{ justifyContent: "flex-end" }}><button className="btn discret" onClick={fermer}>Annuler</button></div>
      </div>
    </div>
  );
}
