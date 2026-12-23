/**
 * Importer des fichiers (J49, ADR 0046) : Markdown, texte, Word, PDF → notes.
 * Lecture sur l'appareil (aucun envoi) ; décompression native du navigateur.
 */
import { useRef, useState } from "react";
import { FileUp } from "lucide-react";
import { EXTENSIONS_IMPORT, importerFichier, type FichierImporte, type Inflater } from "@grio/core";
import { nouvelId, useEtat } from "../etat/magasin";
import { annoncer } from "../composants/Annonce";
import { invoke } from "@tauri-apps/api/core";
import { dansApp } from "../etat/stockage";
import type { DocumentJoint } from "../sources/etat";

/** PDF et Word se gardent aussi tels quels dans le coffre (J50), pour être revus à côté de la note. */
export const aJoindre = (nom: string) => /\.(pdf|docx)$/i.test(nom);
export async function joindreDocument(f: File): Promise<DocumentJoint> {
  const ext = f.name.toLowerCase().endsWith(".pdf") ? "pdf" : "docx";
  const id = crypto.randomUUID();
  if (dansApp()) await invoke("enregistrer_document", new Uint8Array(await f.arrayBuffer()), { headers: { "x-document": id, "x-extension": ext } });
  return { id, ext, nom: f.name.slice(0, 200), taille: f.size };
}

export const inflater: Inflater = async (o, format) => {
  const flux = new Blob([o as BlobPart]).stream().pipeThrough(new DecompressionStream(format));
  return new Uint8Array(await new Response(flux).arrayBuffer());
};

export async function lireFichiers(fichiers: File[]): Promise<{ nom: string; r?: FichierImporte; erreur?: string; document?: DocumentJoint }[]> {
  return Promise.all(fichiers.map(async (f) => {
    try {
      const document = aJoindre(f.name) ? await joindreDocument(f) : undefined;
      // Le texte d'un PDF ou d'un Word est un plus : s'il est illisible, le document reste joint.
      const r = await importerFichier(f.name, new Uint8Array(await f.arrayBuffer()), inflater).catch((e: unknown) => {
        if (document) return { titre: f.name.replace(/\.[^.]+$/, ""), texte: "", avertissement: e instanceof Error ? e.message : "" } as FichierImporte;
        throw e;
      });
      return { nom: f.name, r, ...(document ? { document } : {}) };
    }
    catch (e) { return { nom: f.name, erreur: e instanceof Error ? e.message : typeof e === "string" ? e : "Lecture impossible." }; }
  }));
}

/** Markdown d'un bloc document (pour une note créée par import). */
export const markdownDocument = (d: DocumentJoint) => "```grio-document\n" + JSON.stringify(d) + "\n```\n";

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
export function useCreerNotesImportees(ouvrir: (id: string) => void, espaceId?: string) {
  const { envoyer } = useEtat();
  return (lus: Awaited<ReturnType<typeof lireFichiers>>) => {
    const maintenant = new Date().toISOString();
    const crees: string[] = [];
    for (const l of lus) {
      if (l.erreur) { annoncer(`${l.nom} : ${l.erreur}`); continue; }
      if (!l.r?.texte.trim() && !l.document) { annoncer(`${l.nom} : ${l.r?.avertissement ?? "rien à importer."}`); continue; }
      const id = nouvelId();
      // Document joint en tête (à revoir à côté), puis son texte, modifiable.
      const texte = `${l.document ? markdownDocument(l.document) + "\n" : ""}${l.r?.texte ?? ""}`;
      envoyer({ type: "creer_note", note: { id, titre: l.r?.titre ?? l.nom, texte, modifieLe: maintenant, creeLe: maintenant, ...(espaceId ? { espaceId } : {}) } });
      crees.push(id);
    }
    if (crees.length === 1) ouvrir(crees[0]!);
    if (crees.length > 1) annoncer(`${crees.length} notes importées${espaceId ? "" : " dans « À ranger »"}.`);
  };
}

export function BoutonImporterNotes({ espaceId, ouvrir }: { espaceId?: string | undefined; ouvrir: (id: string) => void }) {
  const creer = useCreerNotesImportees(ouvrir, espaceId);
  const { ouvrir: choisir, element, lecture } = useChoixFichiers(creer);
  return (
    <>
      <button className="btn" onClick={choisir} disabled={lecture} data-tip="Markdown, texte, Word (.docx), PDF ou CSV : le contenu devient une note modifiable (un CSV devient un tableau)">
        <FileUp className="ico" />{lecture ? "Lecture…" : "Importer"}
      </button>
      {element}
    </>
  );
}
