/**
 * Ajouter : une seule ligne pour une tâche ou un créneau.
 * Grio montre ce qu'il a compris (puces modifiables) ; Entrée valide.
 */
import { useOuvrirTache } from "../etat/fiche";
import { useMemo, useRef, useState } from "react";
import { analyserSaisie, repeterCreneaux, type SaisieAnalysee } from "@grio/core";
import { nouvelId, useEtat } from "../etat/magasin";
import { estActivite } from "../etat/types";
import { dateLocale, decalageLocal, heureCourte, isoLocal, jourAbrege, jourCourt } from "../donnees/temps";
import { Pastille } from "./communs";
import { annoncer } from "./Annonce";
import { BoutonMicro, insererDansChamp } from "../voix/BoutonMicro";

const EXEMPLES = ["Rendre CER cyber jeudi 18h 2h", "Basket mardi 19h-20h30 chaque semaine", "Exercices maths demain 45 min"];

export function SaisieRapide({ fermer, nouvelleNote, initial }: { fermer: () => void; nouvelleNote: () => void; initial?: string }) {
  const { etat, envoyer } = useEtat();
  const [texte, setTexte] = useState(initial ?? "");
  const champ = useRef<HTMLInputElement>(null);
  // Corrections de l'élève, prioritaires sur l'interprétation automatique.
  const [corr, setCorr] = useState<Partial<SaisieAnalysee>>({});
  /** undefined = choix automatique, "" = sans espace. */
  const [espaceChoisi, setEspaceChoisi] = useState<string | undefined>(undefined);

  const auto = useMemo(
    () => analyserSaisie(texte, { aujourdhui: dateLocale(), heureActuelle: heureCourte(new Date().toISOString()), espaces: etat.espaces }),
    [texte, etat.espaces],
  );
  const r: SaisieAnalysee = { ...auto, ...corr };
  if (espaceChoisi !== undefined) {
    if (espaceChoisi) r.espaceId = espaceChoisi;
    else delete r.espaceId;
  }
  const espace = etat.espaces.find((e) => e.id === r.espaceId);
  const actifs = etat.espaces.filter((e) => !e.archive);

  const ouvrirTache = useOuvrirTache();
  const valider = () => {
    if (!texte.trim()) return;
    if (r.genre === "tache") {
      const idTache = nouvelId();
      envoyer({ type: "creer_tache", tache: {
        id: idTache, titre: r.titre, etat: "a_faire", dependances: [], notionIds: [], assignees: [],
        ...(r.espaceId ? { espaceId: r.espaceId } : {}),
        ...(r.echeance ? { echeance: isoLocal(r.echeance.date, r.echeance.heure) } : {}),
        ...(r.dureeMinutes ? { dureeEstimee: r.dureeMinutes } : {}),
      } });
      annoncer("Tâche ajoutée : Grio lui trouvera du temps dans le Planning.", { libelle: "Ouvrir", faire: () => ouvrirTache(idTache) });
    } else {
      const date = r.date ?? dateLocale();
      const c = {
        id: nouvelId(), titre: r.titre, sourceId: "manuel",
        debut: isoLocal(date, r.debut ?? "18:00"), fin: isoLocal(date, r.fin ?? "19:00"),
        type: espace && estActivite(espace) ? ("activite" as const) : ("cours" as const),
        ...(r.espaceId ? { espaceId: r.espaceId } : {}),
      };
      if (r.hebdomadaire) {
        const { origines, copies } = repeterCreneaux([c], { repetitions: 20, semainesExclues: etat.vacances, decalage: decalageLocal, nouvelId });
        envoyer({ type: "ajouter_creneaux", creneaux: [...origines, ...copies] });
        annoncer(`Ajouté chaque semaine jusqu'à la fin du semestre (${origines.length + copies.length} fois, vacances sautées).`);
      } else {
        envoyer({ type: "ajouter_creneaux", creneaux: [c] });
        annoncer(`Ajouté au Planning : ${jourAbrege(date)} ${jourCourt(date)}, ${r.debut} – ${r.fin}.`);
      }
    }
    fermer();
  };

  return (
    <div className="voile" onClick={(e) => { if (e.target === e.currentTarget) fermer(); }}>
      <form className="dialogue saisie" role="dialog" aria-label="Ajouter une tâche ou un créneau" onSubmit={(e) => { e.preventDefault(); valider(); }}
        onKeyDown={(e) => { if (e.key === "Escape") fermer(); }}>
        <div className="ligne-avec-micro">
          <input ref={champ} className="ligne-saisie" autoFocus value={texte} onChange={(e) => { setTexte(e.target.value); setCorr({}); setEspaceChoisi(undefined); }}
            placeholder="Ex. Rendre CER cyber jeudi 18h 2h" aria-label="Ce que tu veux ajouter" />
          <BoutonMicro champ={() => champ.current} avant={() => texte.slice(0, champ.current?.selectionStart ?? texte.length)}
            inserer={(t) => { insererDansChamp(champ.current, texte, t, setTexte); setCorr({}); setEspaceChoisi(undefined); }} />
        </div>

        {texte.trim() ? (
          <div className="compris" aria-label="Ce que Grio a compris">
            <div className="choix" role="group" aria-label="Genre">
              <button type="button" aria-pressed={r.genre === "tache"} onClick={() => setCorr({ ...corr, genre: "tache" })} data-tip="Quelque chose à faire ou à rendre : Grio lui trouve du temps">Tâche</button>
              <button type="button" aria-pressed={r.genre === "creneau"} onClick={() => setCorr({ ...corr, genre: "creneau", date: r.date ?? r.echeance?.date ?? dateLocale(), debut: r.debut ?? r.echeance?.heure ?? "18:00", fin: r.fin ?? "19:00" })} data-tip="Un moment fixe de ton agenda (cours, sport, travail)">Créneau</button>
            </div>
            <label className="puce-champ"><Pastille espace={espace} />
              <select value={r.espaceId ?? ""} onChange={(e) => setEspaceChoisi(e.target.value)} aria-label="Espace">
                <option value="">Sans espace</option>
                {actifs.map((e) => <option key={e.id} value={e.id}>{e.nom}</option>)}
              </select>
            </label>
            {/* Tout ce que Grio a compris se corrige sur place (J48). */}
            {r.genre === "tache" ? (
              <>
                <label className="puce-champ" data-tip="Pour quand ? (vide : sans échéance)">Pour
                  <input type="date" value={r.echeance?.date ?? ""} aria-label="Échéance"
                    onChange={(e) => setCorr({ ...corr, ...(e.target.value ? { echeance: { date: e.target.value, heure: r.echeance?.heure ?? "23:59" } } : { echeance: undefined }) } as Partial<SaisieAnalysee>)} /></label>
                <label className="puce-champ" data-tip="Temps de travail estimé">≈
                  <select value={r.dureeMinutes ?? 60} aria-label="Durée estimée" onChange={(e) => setCorr({ ...corr, dureeMinutes: Number(e.target.value) })}>
                    {[15, 30, 45, 60, 90, 120, 180, 240, 360].map((m) => <option key={m} value={m}>{m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60}` : ""}` : `${m} min`}</option>)}
                  </select></label>
              </>
            ) : (
              <>
                <input className="puce-champ" type="date" aria-label="Jour" value={r.date ?? dateLocale()} onChange={(e) => setCorr({ ...corr, date: e.target.value })} />
                <input className="puce-champ" type="time" step={900} aria-label="Début" value={r.debut ?? "18:00"} onChange={(e) => setCorr({ ...corr, debut: e.target.value })} />
                <input className="puce-champ" type="time" step={900} aria-label="Fin" value={r.fin ?? "19:00"} onChange={(e) => setCorr({ ...corr, fin: e.target.value })} />
                <label className="puce-champ"><input type="checkbox" checked={!!r.hebdomadaire} onChange={(e) => setCorr({ ...corr, hebdomadaire: e.target.checked })} />Chaque semaine</label>
              </>
            )}
            <span className="t3 titre-compris">« {r.titre} »</span>
          </div>
        ) : (
          <div className="exemples">
            <span className="etiquette">Écris comme tu parles. Par exemple :</span>
            {EXEMPLES.map((x) => <button type="button" key={x} className="ligne" onClick={() => setTexte(x)}>{x}</button>)}
          </div>
        )}

        <div className="actions" style={{ marginTop: 0, justifyContent: "space-between" }}>
          <button type="button" className="btn discret" onClick={() => { fermer(); nouvelleNote(); }}>Écrire une note plutôt</button>
          <button type="submit" className="btn principal" disabled={!texte.trim()}>Ajouter <span className="touche">Entrée</span></button>
        </div>
      </form>
    </div>
  );
}
