/**
 * Glisser-déposer des fichiers sur la fenêtre (J51).
 * Sur une note ouverte : le fichier s'y ajoute (photo, PDF/Word joint, texte importé).
 * Ailleurs : une note par fichier, comme le bouton « Importer ».
 * La Planche garde sa propre zone (images posées à l'endroit du lâcher).
 */
import { useEffect, useRef, useState } from "react";
import { FileUp } from "lucide-react";
import { EXTENSIONS_IMPORT } from "@grio/core";
import { annoncer } from "../composants/Annonce";
import { lireFichiers, useCreerNotesImportees } from "./importer";

/** La note ouverte s'inscrit ici pour recevoir les fichiers déposés. */
export const depotNote: { recevoir: ((fichiers: File[]) => void) | null } = { recevoir: null };

const avecFichiers = (e: DragEvent) => !!e.dataTransfer && Array.from(e.dataTransfer.types).includes("Files");
const dansPlanche = (e: DragEvent) => e.target instanceof Element && !!e.target.closest(".planche");
const estImage = (f: File) => f.type.startsWith("image/");
const acceptable = (f: File) => estImage(f) || EXTENSIONS_IMPORT.some((x) => f.name.toLowerCase().endsWith(x));

export function DepotFichiers({ ouvrir }: { ouvrir: (id: string) => void }) {
  const creer = useCreerNotesImportees(ouvrir);
  const creerRef = useRef(creer);
  creerRef.current = creer;
  const [survol, setSurvol] = useState<null | "note" | "notes">(null);

  useEffect(() => {
    let profondeur = 0;
    const entre = (e: DragEvent) => {
      if (!avecFichiers(e)) return;
      profondeur++;
      setSurvol(depotNote.recevoir ? "note" : "notes");
    };
    const sort = (e: DragEvent) => { if (avecFichiers(e) && --profondeur <= 0) { profondeur = 0; setSurvol(null); } };
    const dessus = (e: DragEvent) => {
      if (!avecFichiers(e)) return;
      // Sans cela, le système ouvrirait le fichier à la place de Grio.
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
    };
    const lache = async (e: DragEvent) => {
      if (!avecFichiers(e)) return;
      profondeur = 0; setSurvol(null);
      const tous = Array.from(e.dataTransfer?.files ?? []);
      // Une image sur la Planche : la Planche la pose elle-même, au point du lâcher.
      if (dansPlanche(e) && tous.some(estImage)) return;
      e.preventDefault(); e.stopPropagation();
      const fichiers = tous.filter(acceptable);
      const refuses = tous.length - fichiers.length;
      if (refuses) annoncer(`${refuses} fichier${refuses > 1 ? "s" : ""} ignoré${refuses > 1 ? "s" : ""} : Grio lit les images, PDF, Word, Markdown, CSV et textes.`);
      if (!fichiers.length) return;
      if (depotNote.recevoir) { depotNote.recevoir(fichiers); return; }
      const lisibles = fichiers.filter((f) => !estImage(f));
      if (lisibles.length < fichiers.length) annoncer("Ouvre une note pour y déposer une image.");
      if (lisibles.length) creerRef.current(await lireFichiers(lisibles));
    };
    window.addEventListener("dragenter", entre);
    window.addEventListener("dragleave", sort);
    window.addEventListener("dragover", dessus);
    window.addEventListener("drop", lache, true);
    return () => {
      window.removeEventListener("dragenter", entre);
      window.removeEventListener("dragleave", sort);
      window.removeEventListener("dragover", dessus);
      window.removeEventListener("drop", lache, true);
    };
  }, []);

  if (!survol) return null;
  return (
    <div className="voile-depot" aria-hidden="true">
      <div className="carte-depot">
        <FileUp className="ico" />
        <b>{survol === "note" ? "Lâche pour ajouter à cette note" : "Lâche pour créer une note par fichier"}</b>
        <span>Images, PDF, Word, Markdown, CSV ou texte</span>
      </div>
    </div>
  );
}
