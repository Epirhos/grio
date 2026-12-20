/**
 * Réviser (J9) : les questions « ? » des notes deviennent des cartes, planifiées par FSRS-5.
 * Écrire sa réponse avant de voir (récupération active), cours mélangés, jamais de série
 * ni de culpabilisation : un gros retard s'étale sur plusieurs jours.
 */
import { TexteFormules } from "../formules/TexteFormules";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  aCompleter, apercu, debutJourRevision, entrelacer, fileDuJour, secondesParCarte, titreDeNote, type NoteFsrs,
} from "@grio/core";
import { nouvelId, useEtat } from "../etat/magasin";
import { useMemoire, type CarteApp } from "../etat/memoire";
import { CeQueJeSais } from "../bilan/CeQueJeSais";
import { seanceDemandee } from "../navigation";
import { Pastille } from "../composants/communs";
import type { Aller } from "../navigation";

const NOTES: Array<{ g: NoteFsrs; libelle: string }> = [
  { g: 1, libelle: "Oublié" }, { g: 2, libelle: "Difficile" }, { g: 3, libelle: "Bien" }, { g: 4, libelle: "Facile" },
];
const JOUR = 86_400_000;
const delai = (j: number) => (j <= 0 ? "aujourd'hui" : j === 1 ? "demain" : j < 31 ? `dans ${j} j` : j < 365 ? `dans ${Math.round(j / 30)} mois` : "dans 1 an");
const delaiJusque = (iso: string) => delai(Math.round((Date.parse(iso) - Date.now()) / JOUR));
const LIGNES_MAX = 5;
const longue = (c: { reponse: string }) => c.reponse.split("\n").filter((l) => l.trim()).length > LIGNES_MAX;
const pl = (n: number, mot: string) => `${n} ${mot}${n > 1 ? "s" : ""}`;

/** File du jour, partagée avec Aujourd'hui. */
export function useFileDuJour() {
  const { etat } = useEtat();
  const { cartes, etats, journal } = useMemoire();
  return useMemo(() => {
    const maintenant = new Date();
    const debut = debutJourRevision(maintenant).toISOString();
    // Nouvelles déjà vues aujourd'hui = cartes dont la toute première révision date d'aujourd'hui.
    const premiere = new Map<string, string>();
    for (const e of journal) if (!premiere.has(e.carteId) || e.date < premiere.get(e.carteId)!) premiere.set(e.carteId, e.date);
    const dejaVues = [...premiere.values()].filter((d) => d >= debut).length;
    const f = fileDuJour(cartes, etats, { maintenant: maintenant.toISOString(), nouvellesParJour: etat.nouvellesParJour ?? 10, nouvellesDejaVues: dejaVues });
    const file = entrelacer([...f.dues, ...f.nouvelles], (c) => c.espaceId ?? "");
    const minutes = Math.max(1, Math.round((file.length * secondesParCarte(journal)) / 60));
    return { file, retard: f.retard, minutes };
  }, [cartes, etats, journal, etat.nouvellesParJour]);
}

export function Reviser({ aller }: { aller: Aller }) {
  const { etat, envoyer } = useEtat();
  const { cartes, etats } = useMemoire();
  const { file, retard, minutes } = useFileDuJour();
  const [session, setSession] = useState<CarteApp[] | null>(() => {
    const ids = seanceDemandee.cartes;
    seanceDemandee.cartes = null;
    if (!ids?.length) return null;
    const voulues = new Set(ids);
    const l = cartes.filter((c) => voulues.has(c.id));
    return l.length ? l : null;
  });
  const [bilan, setBilan] = useState<number | null>(null);
  const [filtre, setFiltre] = useState<string | null>(null);

  if (session) return <Seance file={session} aller={aller} finir={(n) => { setSession(null); setBilan(n); }} />;

  const prochaine = Object.values(etats).map((m) => m.echeance).filter((d) => d > new Date().toISOString()).sort()[0];
  const espaces = etat.espaces.filter((e) => cartes.some((c) => c.espaceId === e.id));
  const visibles = cartes.filter((c) => filtre === null || c.espaceId === filtre);
  const completer = cartes.filter(aCompleter).length;

  return (
    <div className="page">
      <h1>Réviser</h1>
      {bilan !== null && bilan > 0 && <p className="bilan">{pl(bilan, "carte")} révisée{bilan > 1 ? "s" : ""}.{prochaine ? ` Prochaine révision ${delaiJusque(prochaine)}.` : ""}</p>}

      <section className="bloc depart-revision">
        {file.length ? (
          <>
            <p className="gros">{pl(file.length, "carte")} · ≈ {minutes} min</p>
            {retard > 0 && <p className="t2">On reprend doucement : {file.length} aujourd'hui, les {retard} autres les jours suivants.</p>}
            <p className="t2">Écris ta réponse avant de la voir : c'est ce qui fait retenir.</p>
            <button className="btn principal grand" onClick={() => { setBilan(null); setSession(file); }}>Commencer</button>
          </>
        ) : cartes.length ? (
          <p className="vide">Rien à réviser pour l'instant.{prochaine ? ` Prochaine révision ${delaiJusque(prochaine)}.` : ""}</p>
        ) : (
          <div className="vide explication">
            <p><b>Tes notes deviennent tes révisions.</b></p>
            <p>Dans une note, sélectionne un passage puis « Question » : écris la question, le passage devient la réponse. Ou commence une ligne par « ? », la réponse en dessous.</p>
          </div>
        )}
      </section>

      <CeQueJeSais aller={aller} reviser={(l) => { setBilan(null); setSession(l); }} />

      {cartes.length > 0 && (
        <section className="bloc">
          <span className="etiquette">Toutes les cartes · {cartes.length}{completer ? ` · ${completer} à compléter` : ""}</span>
          {espaces.length > 1 && (
            <div className="puces" role="group" aria-label="Filtrer par cours">
              <button className="puce" aria-pressed={filtre === null} onClick={() => setFiltre(null)}>Tous</button>
              {espaces.map((e) => <button key={e.id} className="puce" aria-pressed={filtre === e.id} onClick={() => setFiltre(filtre === e.id ? null : e.id)}><Pastille espace={e} />{e.nom}</button>)}
            </div>
          )}
          <div className="lignes">
            {visibles.map((c) => {
              const m = etats[c.id];
              const note = etat.notes.find((n) => n.id === c.noteId);
              const statut = aCompleter(c) ? "à compléter" : !m ? "nouvelle" : Date.parse(m.echeance) <= Date.now() ? "à revoir" : `revoir ${delaiJusque(m.echeance)}`;
              return (
                <button key={c.id} className="ligne carte-ligne" onClick={() => aller({ nom: "note", id: c.noteId })}>
                  <span className="titre"><Pastille espace={etat.espaces.find((e) => e.id === c.espaceId)} /><TexteFormules texte={c.question} /></span>
                  <span className="fin">{note ? titreDeNote(note) : ""} · {statut}{longue(c) ? " · longue" : ""}</span>
                </button>
              );
            })}
          </div>
          <label className="reglage-revision t2">Nouvelles cartes par jour
            <select value={etat.nouvellesParJour ?? 10} onChange={(e) => envoyer({ type: "nouvelles_par_jour", valeur: Number(e.target.value) })}>
              {[5, 10, 20, 30].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
        </section>
      )}
    </div>
  );
}

function Seance({ file: depart, finir, aller }: { file: CarteApp[]; finir: (n: number) => void; aller: Aller }) {
  const { etat, envoyer } = useEtat();
  const { etats } = useMemoire();
  const [file, setFile] = useState(depart);
  const [i, setI] = useState(0);
  const [vue, setVue] = useState(false);
  const [essai, setEssai] = useState("");
  const [faites, setFaites] = useState(0);
  const debut = useRef(Date.now());
  const remontees = useRef(new Set<string>());
  const c = file[i];

  const voir = () => setVue(true);
  const noter = (g: NoteFsrs) => {
    if (!c) return;
    envoyer({ type: "reviser_carte", entree: {
      id: nouvelId(), carteId: c.id, date: new Date().toISOString(), note: g, question: c.question, noteId: c.noteId,
      duree: Math.round((Date.now() - debut.current) / 1000),
    } });
    // Oublié : la carte revient une fois en fin de séance.
    const suite = g === 1 && !remontees.current.has(c.id) ? (remontees.current.add(c.id), [...file, c]) : file;
    setFile(suite);
    setFaites(faites + 1);
    if (i + 1 >= suite.length) { finir(faites + 1); return; }
    setI(i + 1); setVue(false); setEssai(""); debut.current = Date.now();
  };

  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      const dansChamp = e.target instanceof HTMLTextAreaElement;
      if (!vue && ((e.key === " " && !dansChamp) || (e.key === "Enter" && (e.ctrlKey || e.metaKey)))) { e.preventDefault(); voir(); }
      else if (vue && !dansChamp && ["1", "2", "3", "4"].includes(e.key)) { e.preventDefault(); noter(Number(e.key) as NoteFsrs); }
      else if (e.key === "Escape") finir(faites);
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  });

  if (!c) return null;
  const choix = apercu(etats[c.id], new Date().toISOString());
  const espace = etat.espaces.find((e) => e.id === c.espaceId);
  const note = etat.notes.find((n) => n.id === c.noteId);

  return (
    <div className="page seance-revision">
      <div className="haut-seance">
        <span className="t3">{i + 1} / {file.length}</span>
        <div className="avancement" role="progressbar" aria-valuenow={i} aria-valuemax={file.length}><i style={{ width: `${(i / file.length) * 100}%` }} /></div>
        <button className="btn discret" onClick={() => finir(faites)}>Arrêter</button>
      </div>
      <p className="meta-carte"><Pastille espace={espace} />{espace?.nom ?? "À ranger"}{!etats[c.id] && " · nouvelle"}</p>
      <h2 className="question"><TexteFormules texte={c.question} /></h2>

      {!vue ? (
        <>
          <textarea className="essai" value={essai} onChange={(e) => setEssai(e.target.value)} placeholder="Ta réponse, de mémoire (facultatif, au clavier ou au stylet)" aria-label="Ta réponse" />
          <button className="btn principal grand" onClick={voir}>Voir la réponse<span className="kbd">Espace</span></button>
        </>
      ) : (
        <>
          <div className={`comparaison${essai.trim() ? " deux" : ""}`}>
            {essai.trim() && <div><span className="etiquette">Ta réponse</span><p>{essai}</p></div>}
            <div><span className="etiquette">Dans ta note</span><p><TexteFormules texte={c.reponse} /></p>
              {longue(c) && <p className="t3">Carte longue : la découper en plusieurs questions aide à retenir.</p>}</div>
          </div>
          <div className="notes-fsrs" role="group" aria-label="Comment ça s'est passé ?">
            {NOTES.map(({ g, libelle }) => (
              <button key={g} className="btn" onClick={() => noter(g)}>
                <b>{libelle}</b><small>{delai(choix[g])}</small><span className="kbd">{g}</span>
              </button>
            ))}
          </div>
        </>
      )}
      {note && <button className="btn discret lien-source" onClick={() => aller({ nom: "note", id: note.id })}>Voir dans « {titreDeNote(note)} »</button>}
    </div>
  );
}
