/**
 * Barre latérale en arbre (J47, ADR 0044).
 * - Un cours se déroule : ses tâches à faire (par échéance), puis ses notes récentes ; 5 de chaque, « Tout voir ».
 * - Une activité se déroule : ses sous-activités (Sport › Basket, Étirements…), puis ses tâches.
 * L'état déroulé est mémorisé sur l'appareil. Badge neutre (jamais rouge) : tâches à faire.
 */
import { useEffect, useState } from "react";
import { ChevronRight, Circle, FileText, Plus } from "lucide-react";
import { titreDeNote, type Espace } from "@grio/core";
import { useEtat } from "../etat/magasin";
import { useOuvrirTache } from "../etat/fiche";
import type { Aller, Route } from "../navigation";
import { Pastille } from "./communs";
import { IconeEspace } from "./icones";
import { CreationEnLigne } from "./CreationEnLigne";
import { ouvrirMenu } from "./MenuContexte";
import { useActionsTache } from "./TacheLigne";

const CLE = "grio.arbre";
const lireOuverts = (): string[] => { try { const v = JSON.parse(localStorage.getItem(CLE) ?? "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 200) : []; } catch { return []; } };
const MAX = 5;

export function ArbreEspaces({ espaces, route, aller }: { espaces: Espace[]; route: Route; aller: Aller }) {
  const { etat } = useEtat();
  const ouvrirTache = useOuvrirTache();
  const actionsTache = useActionsTache();
  const [ouverts, setOuverts] = useState<string[]>(lireOuverts);
  const [creerSous, setCreerSous] = useState<string | null>(null);
  useEffect(() => { localStorage.setItem(CLE, JSON.stringify(ouverts)); }, [ouverts]);
  const basculer = (id: string) => setOuverts((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]));
  const courantEspace = route.nom === "espace" ? route.id : null;
  const courantNote = route.nom === "note" ? route.id : null;
  const tous = etat.espaces.filter((e) => !e.archive);
  const racines = espaces.filter((e) => !e.parentId || !tous.some((p) => p.id === e.parentId));

  const tachesDe = (id: string) => etat.taches.filter((t) => t.espaceId === id && !t.parentId && t.etat !== "fait" && t.etat !== "abandonne")
    .sort((a, b) => (a.echeance ?? "9999").localeCompare(b.echeance ?? "9999"));
  const notesDe = (id: string) => etat.notes.filter((n) => n.espaceId === id && (n.titre.trim() || n.texte.trim())).sort((a, b) => b.modifieLe.localeCompare(a.modifieLe));

  const branche = (e: Espace, niveau: number) => {
    const ouvert = ouverts.includes(e.id);
    const sous = tous.filter((x) => x.parentId === e.id);
    const taches = tachesDe(e.id), notes = notesDe(e.id);
    const activite = e.type !== "matiere";
    const vide = !sous.length && !taches.length && !notes.length && !activite;
    return (
      <div key={e.id} className={`branche niveau-${niveau}`}>
        <div className="ligne-branche">
          <button className="ouvrir-branche" aria-expanded={vide ? undefined : ouvert} aria-label={ouvert ? `Replier ${e.nom}` : `Déplier ${e.nom}`}
            onClick={() => basculer(e.id)} disabled={vide} tabIndex={vide ? -1 : 0}><ChevronRight className="ico" /></button>
          <button className="lien-branche" onClick={() => aller({ nom: "espace", id: e.id })} aria-current={courantEspace === e.id ? "page" : undefined}>
            <Pastille espace={e} />
            <span className="nom-lien">{e.nom}</span>
            {taches.length > 0 && <span className="badge-branche" aria-label={`${taches.length} tâche${taches.length > 1 ? "s" : ""} à faire`}>{taches.length}</span>}
            <IconeEspace id={e.icone} />
          </button>
        </div>
        {ouvert && (
          <div className="enfants-branche" role="group" aria-label={`Contenu de ${e.nom}`}>
            {niveau === 0 && activite && sous.map((s) => branche(s, 1))}
            {niveau === 0 && activite && (creerSous === e.id
              ? <CreationEnLigne genre="activite" parentId={e.id} {...(e.couleur ? { couleurParent: e.couleur } : {})} className="sous" fermer={() => setCreerSous(null)} />
              : <button className="feuille ajout-feuille" onClick={() => setCreerSous(e.id)}><Plus className="ico" />Sous-activité</button>)}
            {taches.slice(0, MAX).map((t) => (
              <button key={t.id} className="feuille" onClick={() => ouvrirTache(t.id)} title={t.titre} onContextMenu={(ev) => ouvrirMenu(ev, actionsTache(t, aller))}><Circle className="ico" /><span className="nom-lien">{t.titre}</span></button>
            ))}
            {notes.slice(0, MAX).map((n) => (
              <button key={n.id} className="feuille" onClick={() => aller({ nom: "note", id: n.id })} aria-current={courantNote === n.id ? "page" : undefined} title={titreDeNote(n)}>
                <FileText className="ico" /><span className="nom-lien">{titreDeNote(n)}</span>
              </button>
            ))}
            {(taches.length > MAX || notes.length > MAX) && <button className="feuille tout-voir" onClick={() => aller({ nom: "espace", id: e.id })}>Tout voir</button>}
          </div>
        )}
      </div>
    );
  };

  return <div className="arbre">{racines.map((e) => branche(e, 0))}</div>;
}
