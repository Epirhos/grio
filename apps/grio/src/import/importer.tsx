/**
 * Importer des fichiers (J49, ADR 0046) : Markdown, texte, Word, PDF → notes.
 * Lecture sur l'appareil (aucun envoi) ; décompression native du navigateur.
 */
import { useRef, useState } from "react";
import { FileUp } from "lucide-react";
import { EXTENSIONS_IMPORT, importerFichier, type FichierImporte, type Inflater } from "@grio/core";
import { nouvelId, useEtat } from "../etat/magasin";
import { annoncer } from "../composants/Annonce";

const inflater: Inflater = async (o, format) => {
  const flux = new Blob([o as BlobPart]).stream().pipeThrough(new DecompressionStream(format));
  return new Uint8Array(await new Response(flux).arrayBuffer());
};

export async function lireFichiers(fichiers: File[]): Promise<{ nom: string; r?: FichierImporte; erreur?: string }[]> {
  return Promise.all(fichiers.map(async (f) => {
    try { return { nom: f.name, r: await importerFichier(f.name, new Uint8Array(await f.arrayBuffer()), inflater) }; }
    catch (e) { return { nom: f.name, erreur: e instanceof Error ? e.message : "Lecture impossible." }; }
  }));
}

/** Un champ fichier caché + un déclencheur. `recu` reçoit les fichiers lus. */
export function useChoixFichiers(recu: (lus: Awaited<ReturnType<typeof lireFichiers>>) => void, multiple = true) {
  const champ = useRef<HTMLInputElement>(null);
  const [lecture, setLecture] = useState(false);
  const element = (
    <input ref={champ} type="file" hidden aria-hidden="true" multiple={multiple} accept={EXTENSIONS_IMPORT.join(",")}
      onChange={async (e) => {
        const fs = Array.from(e.target.files ?? []);
        e.target.value = "";
        if (!fs.length) return;
        setLecture(true);
        try { recu(await lireFichiers(fs)); } finally { setLecture(false); }
      }} />
  );
  return { ouvrir: () => champ.current?.click(), element, lecture };
}

/** Bouton « Importer » de la liste des notes : une note par fichier, rangée dans le cours filtré s'il y en a un. */
export function BoutonImporterNotes({ espaceId, ouvrir }: { espaceId?: string | undefined; ouvrir: (id: string) => void }) {
  const { envoyer } = useEtat();
  const { ouvrir: choisir, element, lecture } = useChoixFichiers((lus) => {
    const maintenant = new Date().toISOString();
    const crees: string[] = [];
    for (const l of lus) {
      if (l.erreur) { annoncer(`${l.nom} : ${l.erreur}`); continue; }
      if (!l.r?.texte.trim()) { annoncer(`${l.nom} : ${l.r?.avertissement ?? "rien à importer."}`); continue; }
      const id = nouvelId();
      envoyer({ type: "creer_note", note: { id, titre: l.r.titre, texte: l.r.texte, modifieLe: maintenant, creeLe: maintenant, ...(espaceId ? { espaceId } : {}) } });
      crees.push(id);
    }
    if (crees.length === 1) ouvrir(crees[0]!);
    if (crees.length > 1) annoncer(`${crees.length} notes importées${espaceId ? "" : " dans « À ranger »"}.`);
  });
  return (
    <>
      <button className="btn" onClick={choisir} disabled={lecture} data-tip="Markdown, texte, Word (.docx) ou PDF : le texte devient une note modifiable">
        <FileUp className="ico" />{lecture ? "Lecture…" : "Importer"}
      </button>
      {element}
    </>
  );
}
