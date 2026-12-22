/**
 * Notes récentes (J48) : revenir en un clic aux 3 dernières notes touchées, d'où que l'on soit.
 * Ordre = dernière ouverture sur l'appareil, sinon dernière modification. Ctrl+Tab passe de l'une à l'autre.
 */
import { useEffect, useState } from "react";
import { FileText } from "lucide-react";
import { titreDeNote } from "@grio/core";
import { useEtat } from "../etat/magasin";
import type { Aller, Route } from "../navigation";
import { Pastille } from "./communs";

const CLE = "grio.recentes";
const lire = (): string[] => { try { const v = JSON.parse(localStorage.getItem(CLE) ?? "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 10) : []; } catch { return []; } };

export function NotesRecentes({ route, aller }: { route: Route; aller: Aller }) {
  const { etat } = useEtat();
  const [ouvertes, setOuvertes] = useState(lire);
  const courante = route.nom === "note" ? route.id : null;
  useEffect(() => {
    if (!courante) return;
    setOuvertes((o) => { const n = [courante, ...o.filter((x) => x !== courante)].slice(0, 10); localStorage.setItem(CLE, JSON.stringify(n)); return n; });
  }, [courante]);
  const existe = new Map(etat.notes.filter((n) => n.titre.trim() || n.texte.trim()).map((n) => [n.id, n]));
  const parModif = [...existe.values()].sort((a, b) => b.modifieLe.localeCompare(a.modifieLe)).map((n) => n.id);
  const ids = [...new Set([...ouvertes.filter((id) => existe.has(id)), ...parModif])].slice(0, 3);
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (!e.ctrlKey || e.key !== "Tab") return;
      const cible = courante ? ids.find((id) => id !== courante) : ids[0];
      if (cible) { e.preventDefault(); aller({ nom: "note", id: cible }); }
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [ids, courante, aller]);
  if (!ids.length) return null;
  return (
    <>
      <div className="etiquette groupe"><span>Récentes</span></div>
      <nav className="nav recentes" aria-label="Notes récentes">
        {ids.map((id) => {
          const n = existe.get(id)!;
          const e = etat.espaces.find((x) => x.id === n.espaceId);
          return (
            <button key={id} onClick={() => aller({ nom: "note", id })} aria-current={courante === id ? "page" : undefined} title={titreDeNote(n)}>
              {e ? <Pastille espace={e} /> : <FileText className="ico" />}<span className="nom-lien">{titreDeNote(n)}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
