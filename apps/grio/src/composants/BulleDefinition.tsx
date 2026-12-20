/** Bulle du lexique : la définition d'un terme souligné, et d'où elle vient. */
import { useEffect, useRef } from "react";
import { titreDeNote, type Definition } from "@grio/core";
import { useEtat } from "../etat/magasin";
import type { Aller } from "../navigation";

export interface Bulle { cle: string; defs: Definition[]; x: number; y: number }

export function BulleDefinition({ bulle, fermer, aller, garder }: { bulle: Bulle; fermer: () => void; aller: Aller; garder: (g: boolean) => void }) {
  const { etat, envoyer } = useEtat();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const touche = (e: KeyboardEvent) => { if (e.key === "Escape") fermer(); };
    const dehors = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node) && !(e.target as Element).closest?.(".terme")) fermer(); };
    window.addEventListener("keydown", touche);
    window.addEventListener("pointerdown", dehors);
    return () => { window.removeEventListener("keydown", touche); window.removeEventListener("pointerdown", dehors); };
  }, [fermer]);
  const largeur = 300;
  const x = Math.max(8, Math.min(bulle.x, window.innerWidth - largeur - 8));
  const plusieurs = bulle.defs.length > 1;
  return (
    <div ref={ref} className="bulle-definition" role="dialog" aria-label={`Définition : ${bulle.defs[0]?.terme ?? ""}`}
      style={{ left: x, top: bulle.y, width: largeur }} onPointerEnter={() => garder(true)} onPointerLeave={() => garder(false)}>
      <b>{bulle.defs[0]?.terme}</b>
      {plusieurs && <span className="t3"> · {bulle.defs.length} définitions</span>}
      {bulle.defs.map((d, i) => {
        const note = etat.notes.find((n) => n.id === d.noteId);
        return (
          <div key={i} className="def">
            <p>{d.definition}</p>
            {note && <button className="btn discret" onClick={() => { fermer(); aller({ nom: "note", id: note.id }); }}>Voir dans « {titreDeNote(note)} »</button>}
          </div>
        );
      })}
      <button className="btn discret masquer" onClick={() => { envoyer({ type: "lexique_masque", cle: bulle.cle, masque: true }); fermer(); }}>Ne plus souligner ce terme</button>
    </div>
  );
}
