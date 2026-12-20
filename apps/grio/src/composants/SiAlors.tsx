/**
 * « Si… alors » (C4, J31, ADR 0028 ; refait en J46, ADR 0043) : intention de mise en œuvre.
 * Rien n'est enregistré sans geste de l'élève.
 */
import { useEffect, useRef, useState } from "react";
import { LONGUEUR_MAX_SI_ALORS, siAlorsValide, type Tache } from "@grio/core";
import { useEtat } from "../etat/magasin";
import { dateLocaleDe, heureCourte, jourLong } from "../donnees/temps";

/** Ouvrir la fiche avec le curseur dans le champ (après un ajout rapide). */
export const viserSiAlors: { id: string | null } = { id: null };

/** « Si mardi 18:00, alors ouvrir le sujet » ⇄ { quand, action } (le modèle garde une seule phrase). */
export function decouperSiAlors(s: string | undefined): { quand: string; action: string } {
  const m = /^\s*(?:si|quand)\s+(.+?)\s*,\s*(?:alors\s+)?(?:je\s+)?(.+)$/i.exec(s ?? "");
  return m ? { quand: m[1]!.trim(), action: m[2]!.trim() } : { quand: "", action: (s ?? "").trim() };
}
export const composerSiAlors = (quand: string, action: string) => (quand.trim() && action.trim() ? `Si ${quand.trim()}, alors ${action.trim()}` : "");

/**
 * « Quand je commence » (J46, refonte du Si… alors) : décider à l'avance du moment et du tout premier geste.
 * Replié par défaut, en bas de la fiche ; deux champs courts avec des propositions à toucher.
 * La phrase revient au bon moment : dans « Prochain pas » et au début du focus.
 */
export function ChampSiAlors({ tache, enregistrer }: { tache: Tache; enregistrer: (s: string | null) => void }) {
  const { etat } = useEtat();
  const depart = decouperSiAlors(tache.siAlors);
  const [quand, setQuand] = useState(depart.quand);
  const [action, setAction] = useState(depart.action);
  const vise = viserSiAlors.id === tache.id;
  const [ouvert, setOuvert] = useState(() => vise || !!tache.siAlors);
  const champ = useRef<HTMLInputElement>(null);
  useEffect(() => { const d = decouperSiAlors(tache.siAlors); setQuand(d.quand); setAction(d.action); }, [tache.id, tache.siAlors]);
  useEffect(() => { if (vise) { viserSiAlors.id = null; champ.current?.focus(); } }, [vise]);

  const prochain = etat.creneaux.filter((c) => c.tacheId === tache.id && Date.parse(c.debut) > Date.now()).sort((a, b) => a.debut.localeCompare(b.debut))[0];
  const etape = etat.taches.filter((x) => x.parentId === tache.id && x.etat !== "fait" && x.etat !== "abandonne").sort((a, b) => (a.ordre ?? 0) - (b.ordre ?? 0))[0];
  const jour = (iso: string) => jourLong(dateLocaleDe(iso)).split(" ")[0]!.toLowerCase();
  const moments = [...new Set([
    ...(prochain ? [`${jour(prochain.debut)} à ${heureCourte(prochain.debut).replace(":", " h ")}`.replace(/ h 00$/, " h")] : []),
    "je rentre des cours", "j'ai fini de manger", "je m'assois à mon bureau",
  ])].slice(0, 4);
  const gestes = [...new Set([...(etape ? [etape.titre.charAt(0).toLowerCase() + etape.titre.slice(1)] : []), "ouvrir le sujet", "relire mes notes 5 min", "écrire le plan"])].slice(0, 4);

  const sauver = (q: string, a: string) => {
    const s = composerSiAlors(q, a);
    if (s === (tache.siAlors ?? "")) return;
    if (!q.trim() && !a.trim()) enregistrer(null);
    else if (s && siAlorsValide(s)) enregistrer(s);
  };

  if (!ouvert) return (
    <button className="puce ajout si-alors-ouvrir" onClick={() => { setOuvert(true); setTimeout(() => champ.current?.focus(), 0); }}
      title="Décider à l'avance du moment et du premier geste aide vraiment à s'y mettre">+ Décider quand je commence</button>
  );
  return (
    <div className="champ si-alors" role="group" aria-labelledby={`sa-${tache.id}`}>
      <span className="etiquette" id={`sa-${tache.id}`}>Quand je commence · facultatif</span>
      <label className="ligne-si-alors-champ"><span>Quand</span>
        <input ref={champ} value={quand} maxLength={LONGUEUR_MAX_SI_ALORS / 2} placeholder="mardi à 18 h" onChange={(e) => setQuand(e.target.value)} onBlur={() => sauver(quand, action)}
          onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} />
      </label>
      {!quand && <div className="puces propositions">{moments.map((m) => <button key={m} className="puce" onClick={() => { setQuand(m); sauver(m, action); }}>{m}</button>)}</div>}
      <label className="ligne-si-alors-champ"><span>je</span>
        <input value={action} maxLength={LONGUEUR_MAX_SI_ALORS / 2} placeholder="ouvre le sujet" onChange={(e) => setAction(e.target.value)} onBlur={() => sauver(quand, action)}
          onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} />
      </label>
      {!action && <div className="puces propositions">{gestes.map((g) => <button key={g} className="puce" onClick={() => { setAction(g); sauver(quand, g); }}>{g}</button>)}</div>}
      <p className="t3 aide-si-alors">Un moment précis et un tout premier geste : Grio te le rappelle dans « Prochain pas » et au début du focus.</p>
      {(quand || action) && <button className="btn discret retirer-si-alors" onClick={() => { setQuand(""); setAction(""); enregistrer(null); setOuvert(false); }}>Retirer</button>}
    </div>
  );
}

/** Ligne discrète (Prochain pas, focus). Texte brut. */
export function LigneSiAlors({ texte }: { texte?: string | undefined }) {
  if (!texte) return null;
  return <p className="ligne-si-alors">{texte}</p>;
}
