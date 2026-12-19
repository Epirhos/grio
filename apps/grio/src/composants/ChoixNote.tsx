/**
 * Choisir une note : recherche instantanée (sans accents), flèches + Entrée, « Créer la note ».
 * Sert pour « Lier » (bouton, stylet), le raccourci « [[ » et la recherche rapide Ctrl K.
 */
import { useEffect, useRef, useState } from "react";
import { Plus, Search } from "lucide-react";
import { titreDeNote } from "@grio/core";
import { useEtat } from "../etat/magasin";
import { useIndex } from "../etat/index";
import { Pastille } from "./communs";

export function ChoixNote({ requete: initiale = "", exclure, creer, choisir, fermer, etiquette, position }: {
  requete?: string;
  exclure?: string;
  /** Absent : pas d'option « Créer » (ex. Ctrl K). */
  creer?: (titre: string) => void;
  choisir: (id: string) => void;
  fermer: () => void;
  etiquette: string;
  /** Position flottante (sous le curseur) ; absente = dialogue centré. */
  position?: { x: number; y: number };
}) {
  const { etat } = useEtat();
  const index = useIndex();
  const [q, setQ] = useState(initiale);
  const [i, setI] = useState(0);
  const liste = useRef<HTMLDivElement>(null);

  const trouves = q.trim()
    ? index.chercher(q, 30).map((r) => r.id)
    : [...etat.notes].filter((n) => n.titre.trim() || n.texte.trim()).sort((a, b) => b.modifieLe.localeCompare(a.modifieLe)).slice(0, 12).map((n) => n.id);
  const ids = trouves.filter((id) => id !== exclure);
  const exact = ids.some((id) => (index.titre(id) ?? "").toLowerCase() === q.trim().toLowerCase());
  const options: Array<{ cle: string; agir: () => void }> = [
    ...ids.map((id) => ({ cle: id, agir: () => choisir(id) })),
    ...(creer && q.trim() && !exact ? [{ cle: "+", agir: () => creer(q.trim()) }] : []),
  ];
  useEffect(() => setI(0), [q]);
  useEffect(() => { liste.current?.querySelector(`[data-i="${i}"]`)?.scrollIntoView({ block: "nearest" }); }, [i]);

  const contenu = (
    <div className={`choix-note${position ? " flottant" : " dialogue"}`} role="dialog" aria-label={etiquette}
      style={position ? { left: Math.max(12, Math.min(position.x, window.innerWidth - 372)), top: Math.min(position.y, window.innerHeight - 330) } : undefined} onMouseDown={(e) => e.stopPropagation()}>
      <label className="recherche"><Search className="ico" />
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={creer ? "Chercher ou créer une note…" : "Chercher une note…"}
          aria-label={etiquette} role="combobox" aria-expanded="true" aria-controls="choix-note-liste" aria-activedescendant={`choix-${i}`}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setI((x) => Math.min(options.length - 1, x + 1)); }
            else if (e.key === "ArrowUp") { e.preventDefault(); setI((x) => Math.max(0, x - 1)); }
            else if (e.key === "Enter") { e.preventDefault(); options[i]?.agir(); }
            else if (e.key === "Escape") { e.preventDefault(); fermer(); }
          }} />
      </label>
      <div className="options" role="listbox" id="choix-note-liste" ref={liste}>
        {options.map((o, k) => {
          if (o.cle === "+") return (
            <button key="+" id={`choix-${k}`} data-i={k} role="option" aria-selected={k === i} className="option creer" onMouseEnter={() => setI(k)} onClick={o.agir}>
              <Plus className="ico" />Créer la note « {q.trim()} »
            </button>
          );
          const n = etat.notes.find((x) => x.id === o.cle)!;
          const e = etat.espaces.find((x) => x.id === n.espaceId);
          return (
            <button key={o.cle} id={`choix-${k}`} data-i={k} role="option" aria-selected={k === i} className="option" onMouseEnter={() => setI(k)} onClick={o.agir}>
              <Pastille espace={e} /><span className="titre">{titreDeNote(n)}</span><span className="fin">{e?.nom ?? "À ranger"}</span>
            </button>
          );
        })}
        {!options.length && <p className="vide">{q.trim() ? "Aucune note ne correspond." : "Aucune note pour l'instant."}</p>}
      </div>
    </div>
  );
  return position ? (
    <><div className="voile-transparent" onMouseDown={fermer} />{contenu}</>
  ) : (
    <div className="voile" onMouseDown={(e) => { if (e.target === e.currentTarget) fermer(); }}>{contenu}</div>
  );
}
