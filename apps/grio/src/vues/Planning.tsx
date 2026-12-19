import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus, X } from "lucide-react";
import {
  ajouterJours, conflits, equilibre, filtrerParVue, lundiDe, placerTache, repeterCreneaux, vuesParDefaut,
  type Creneau, type TypeEspace, type Vue,
} from "@grio/core";
import { nouvelId, useEtat } from "../etat/magasin";
import { estActivite } from "../etat/types";
import { Pastille, varCouleur } from "../composants/communs";
import { annoncer } from "../composants/Annonce";
import { BoutonImport } from "../composants/ImportIcs";
import { enHeures, minutesPlanifiees, ouverte, TacheLigne } from "../composants/TacheLigne";
import {
  dateLocale, dateLocaleDe, decalageLocal, heureCourte, heureDecimale, isoLocal, jourAbrege, jourCourt,
  joursDeLaSemaine, lundiCourant, numeroDuJour,
} from "../donnees/temps";

const DEBUT = 7, FIN = 23, PX_HEURE = 40;
const NOMS_TYPES: Record<TypeEspace | "sans_espace", string> = {
  matiere: "Cours", sport: "Sport", creation: "Création", reseau_social: "Réseaux", projet: "Projets", ecriture: "Écriture", autre: "Autre", sans_espace: "Sans espace",
};
const COULEUR_TYPE: Record<TypeEspace | "sans_espace", string> = {
  matiere: "blue", sport: "amber", creation: "violet", reseau_social: "rose", projet: "green", ecriture: "teal", autre: "violet", sans_espace: "blue",
};

export function Planning() {
  const { etat, envoyer } = useEtat();
  const [lundi, setLundi] = useState(lundiCourant());
  const [vueId, setVueId] = useState<string | null>(null);
  const [selection, setSelection] = useState<Set<string>>(new Set());
  const [panneau, setPanneau] = useState<null | "repeter" | "vue" | "creneau">(null);
  /** Tâche choisie pour un placement à la main : la prochaine touche dans la grille la place. */
  const [tacheChoisie, setTacheChoisie] = useState<string | null>(null);
  const [propositions, setPropositions] = useState<{ tacheId: string; creneaux: Creneau[]; manque: number } | null>(null);

  const jours = joursDeLaSemaine(lundi);
  const fournies = useMemo(() => vuesParDefaut(etat.espaces), [etat.espaces]);
  const toutesVues: Vue[] = [...fournies, ...etat.vues];
  const vue = toutesVues.find((v) => v.id === vueId) ?? null;
  const espace = (id?: string) => etat.espaces.find((e) => e.id === id);

  const semaine = etat.creneaux.filter((c) => jours.includes(dateLocaleDe(c.debut)));
  const visibles = filtrerParVue(semaine, vue);
  const enVacances = etat.vacances.includes(lundi);

  // Mise à jour fonctionnelle : deux touches rapides (ou un lasso au stylet) ne s'écrasent pas.
  const basculer = (id: string) =>
    setSelection((avant) => {
      const s = new Set(avant);
      if (s.has(id)) s.delete(id); else s.add(id);
      return s;
    });
  const changerSemaine = (n: number) => { setLundi(ajouterJours(lundi, 7 * n)); setSelection(new Set()); };

  const besoin = (t: { dureeEstimee?: number }) => t.dureeEstimee ?? 60;
  const aPlanifier = etat.taches
    .filter((t) => ouverte(t) && minutesPlanifiees(t.id, etat.creneaux) < besoin(t))
    .sort((a, b) => (a.echeance ?? "9999").localeCompare(b.echeance ?? "9999"));

  const proposer = (tacheId: string) => {
    const t = etat.taches.find((x) => x.id === tacheId);
    if (!t) return;
    const maintenant = new Date();
    const reste = besoin(t) - minutesPlanifiees(t.id, etat.creneaux);
    const r = placerTache({ ...t, dureeEstimee: reste }, etat.creneaux, {
      maintenant: { date: dateLocale(maintenant), heure: heureCourte(maintenant.toISOString()) }, decalage: decalageLocal, nouvelId,
    });
    setTacheChoisie(null);
    setPropositions({ tacheId, creneaux: r.propositions, manque: r.manque });
    const premiere = r.propositions[0];
    if (premiere) setLundi(lundiDe(dateLocaleDe(premiere.debut)));
  };

  /** Placement à la main : l'heure touchée, arrondie à la demi-heure. */
  const placerIci = (jour: string, y: number) => {
    const t = etat.taches.find((x) => x.id === tacheChoisie);
    if (!t) return;
    const debutMin = Math.round(((DEBUT + y / PX_HEURE) * 60) / 30) * 30;
    const duree = Math.min(90, Math.max(30, besoin(t) - minutesPlanifiees(t.id, etat.creneaux)));
    const finMin = Math.min(debutMin + duree, FIN * 60);
    const hh = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
    envoyer({ type: "ajouter_creneaux", creneaux: [{
      id: nouvelId(), titre: t.titre, type: "travail", sourceId: "manuel", tacheId: t.id,
      debut: isoLocal(jour, hh(debutMin)), fin: isoLocal(jour, hh(finMin)), ...(t.espaceId ? { espaceId: t.espaceId } : {}),
    }] });
    setTacheChoisie(null);
    annoncer(`« ${t.titre} » placée ${jourAbrege(jour)} ${hh(debutMin)} – ${hh(finMin)}.`);
  };

  const minutes = equilibre(semaine, etat.espaces);
  const total = Object.values(minutes).reduce((a, b) => a + b, 0);
  const types = (Object.keys(minutes) as Array<keyof typeof minutes>).filter((k) => minutes[k] > 0);

  return (
    <div className="page large">
      <div className="entete">
        <h1>Planning</h1>
        <span className="sous-titre">Semaine du {jourCourt(lundi)}{enVacances ? " · vacances" : ""}</span>
        <div className="droite">
          <button className="btn icone discret" onClick={() => changerSemaine(-1)} aria-label="Semaine précédente"><ChevronLeft className="ico" /></button>
          <button className="btn discret" onClick={() => { setLundi(lundiCourant()); setSelection(new Set()); }}>Aujourd'hui</button>
          <button className="btn icone discret" onClick={() => changerSemaine(1)} aria-label="Semaine suivante"><ChevronRight className="ico" /></button>
          <button className="btn" onClick={() => setPanneau("creneau")}><Plus className="ico" />Créneau</button>
          <BoutonImport importe={(d) => { if (d) setLundi(lundiDe(d)); }} />
          <button className="btn" onClick={() => setSelection(new Set(visibles.map((c) => c.id)))} disabled={!visibles.length}>Toute la semaine</button>
          <button className={`btn${selection.size ? " principal" : ""}`} disabled={!selection.size} onClick={() => setPanneau("repeter")}>
            Répéter{selection.size ? ` (${selection.size})` : ""}
          </button>
        </div>
      </div>

      <div className="puces" role="group" aria-label="Vues">
        <button className="puce" aria-pressed={vueId === null} onClick={() => setVueId(null)}>Tout</button>
        {fournies.map((v) => (
          <button key={v.id} className="puce" aria-pressed={vueId === v.id} onClick={() => setVueId(v.id)}>
            <Pastille espace={{ type: v.id === "cours" ? "matiere" : "sport", couleur: v.id === "cours" ? "blue" : "rose" }} />{v.nom}
          </button>
        ))}
        {etat.vues.length > 0 && <span className="separateur" />}
        {etat.vues.map((v) => (
          <button key={v.id} className="puce" aria-pressed={vueId === v.id} onClick={() => setVueId(v.id)}
            onContextMenu={(e) => { e.preventDefault(); if (confirm(`Supprimer la vue « ${v.nom} » ? Les créneaux ne sont pas touchés.`)) { envoyer({ type: "supprimer_vue", id: v.id }); if (vueId === v.id) setVueId(null); } }}>
            {v.nom}
          </button>
        ))}
        <button className="puce ajout" onClick={() => setPanneau("vue")}><Plus className="ico" style={{ width: 14, height: 14 }} />Vue</button>
      </div>

      {aPlanifier.length > 0 && (
        <section className="a-planifier" aria-label="À planifier">
          <span className="etiquette">À planifier · touche une tâche puis une heure, ou laisse Grio proposer</span>
          {aPlanifier.map((t) => (
            <div key={t.id}>
              <TacheLigne tache={t} choisie={tacheChoisie === t.id}
                onChoisir={() => { setPropositions(null); setTacheChoisie(tacheChoisie === t.id ? null : t.id); }}
                actions={<button className="btn" onClick={() => proposer(t.id)}>Placer pour moi</button>} />
              {tacheChoisie === t.id && <p className="proposition-info">Touche une heure dans la grille : Grio y place {enHeures(Math.min(90, besoin(t) - minutesPlanifiees(t.id, etat.creneaux)))}.</p>}
              {propositions?.tacheId === t.id && (
                <div className="proposition-info">
                  {propositions.creneaux.length
                    ? <>Proposé : {propositions.creneaux.map((c) => `${jourAbrege(dateLocaleDe(c.debut))} ${jourCourt(dateLocaleDe(c.debut))} ${heureCourte(c.debut)} – ${heureCourte(c.fin)}`).join(" ; ")}.</>
                    : <>Aucun temps libre avant l'échéance.</>}
                  {propositions.manque > 0 && <> Il manque {enHeures(propositions.manque)} : libère un créneau ou repousse l'échéance.</>}
                  <span className="actions" style={{ marginTop: "var(--sp-2)" }}>
                    {propositions.creneaux.length > 0 && <button className="btn principal" onClick={() => {
                      envoyer({ type: "ajouter_creneaux", creneaux: propositions.creneaux });
                      annoncer(`${propositions.creneaux.length} séance${propositions.creneaux.length > 1 ? "s" : ""} ajoutée${propositions.creneaux.length > 1 ? "s" : ""} au Planning.`);
                      setPropositions(null);
                    }}>Valider</button>}
                    <button className="btn discret" onClick={() => setPropositions(null)}>Annuler</button>
                  </span>
                </div>
              )}
            </div>
          ))}
        </section>
      )}

      <div className="semaine" style={{ marginTop: "var(--sp-4)" }}>
        <span />
        {jours.map((j) => (
          <div key={j} className={`jour${j === dateLocale() ? " aujourdhui" : ""}`}>{jourAbrege(j)}<b>{numeroDuJour(j)}</b></div>
        ))}
        <div className="heures" style={{ height: (FIN - DEBUT) * PX_HEURE }}>
          {Array.from({ length: (FIN - DEBUT) / 2 + 1 }, (_, i) => DEBUT + 1 + i * 2).filter((h) => h < FIN).map((h) => (
            <span key={h} style={{ top: (h - DEBUT) * PX_HEURE }}>{String(h).padStart(2, "0")}:00</span>
          ))}
        </div>
        {jours.map((j) => (
          <div key={j} className={`colonne${enVacances ? " vacances" : ""}${tacheChoisie ? " cible" : ""}`} style={{ height: (FIN - DEBUT) * PX_HEURE }}
            onClick={(ev) => { if (tacheChoisie) placerIci(j, ev.clientY - ev.currentTarget.getBoundingClientRect().top); }}>
            {Array.from({ length: (FIN - DEBUT) / 2 }, (_, i) => <div key={i} className="trait" style={{ top: (1 + i * 2) * PX_HEURE }} />)}
            {visibles.filter((c) => dateLocaleDe(c.debut) === j).map((c) => {
              const e = espace(c.espaceId);
              const haut = Math.max(0, heureDecimale(c.debut) - DEBUT) * PX_HEURE;
              const hauteur = Math.max(18, (heureDecimale(c.fin) - Math.max(DEBUT, heureDecimale(c.debut))) * PX_HEURE - 2);
              return (
                <button key={c.id} className={`creneau${e && estActivite(e) ? " activite" : ""}`} aria-pressed={selection.has(c.id)}
                  style={{ ...varCouleur(e?.couleur), top: haut + 1, height: hauteur }} onClick={(ev) => { ev.stopPropagation(); basculer(c.id); }}
                  title={`${c.titre} · ${heureCourte(c.debut)} – ${heureCourte(c.fin)}`}>
                  <b>{c.titre}</b><span>{heureCourte(c.debut)} – {heureCourte(c.fin)}</span>
                </button>
              );
            })}
            {propositions?.creneaux.filter((c) => dateLocaleDe(c.debut) === j).map((c) => (
              <div key={c.id} className="creneau proposition" style={{ ...varCouleur(espace(c.espaceId)?.couleur), top: (heureDecimale(c.debut) - DEBUT) * PX_HEURE + 1, height: (heureDecimale(c.fin) - heureDecimale(c.debut)) * PX_HEURE - 2 }}>
                <b>{c.titre}</b><span>proposé · {heureCourte(c.debut)} – {heureCourte(c.fin)}</span>
              </div>
            ))}
          </div>
        ))}
      </div>

      {total > 0 && (
        <section className="bloc">
          <span className="etiquette">Équilibre de la semaine</span>
          <div className="equilibre">{types.map((k) => <i key={k} style={{ ...varCouleur(COULEUR_TYPE[k]), width: `${(minutes[k] / total) * 100}%` }} />)}</div>
          <div className="legende">{types.map((k) => <span key={k}><span className="pastille" style={varCouleur(COULEUR_TYPE[k])} />{NOMS_TYPES[k]} {String(Math.round(minutes[k] / 6) / 10).replace(".", ",")} h</span>)}</div>
        </section>
      )}

      {panneau === "repeter" && (
        <PanneauRepeter selection={etat.creneaux.filter((c) => selection.has(c.id))} fermer={() => setPanneau(null)}
          valide={() => { setSelection(new Set()); setPanneau(null); }} />
      )}
      {panneau === "vue" && <DialogueVue fermer={() => setPanneau(null)} creee={(id) => { setVueId(id); setPanneau(null); }} />}
      {panneau === "creneau" && <DialogueCreneau lundi={lundi} fermer={() => setPanneau(null)} />}
    </div>
  );
}

/* ---------- Répéter : mêmes règles que packages/core/src/planning.ts ---------- */

function PanneauRepeter({ selection, fermer, valide }: { selection: Creneau[]; fermer: () => void; valide: () => void }) {
  const { etat, envoyer } = useEtat();
  const [intervalle, setIntervalle] = useState(1);
  const [repetitions, setRepetitions] = useState(8);

  const { origines, copies } = useMemo(
    () => repeterCreneaux(selection, { repetitions, intervalle, semainesExclues: etat.vacances, decalage: decalageLocal, nouvelId }),
    [selection, repetitions, intervalle, etat.vacances],
  );
  const trouves = conflits(copies, etat.creneaux);
  const lundiOrigine = lundiDe(dateLocaleDe(selection[0]?.debut ?? new Date().toISOString()));
  const semaines = Array.from({ length: repetitions }, (_, k) => ajouterJours(lundiOrigine, 7 * intervalle * (k + 1)));

  return (
    <aside className="panneau" aria-label="Répéter">
      <div className="entete">
        <div><h2>Répéter {selection.length} créneau{selection.length > 1 ? "x" : ""}</h2>
          <p className="sous-titre" style={{ fontSize: "var(--fs-13)" }}>{[...new Set(selection.map((c) => c.titre))].join(", ")}</p></div>
        <div className="droite"><button className="btn icone discret" onClick={fermer} aria-label="Fermer"><X className="ico" /></button></div>
      </div>
      <div className="champ"><span className="etiquette">Fréquence</span>
        <div className="choix">
          <button aria-pressed={intervalle === 1} onClick={() => setIntervalle(1)}>Chaque semaine</button>
          <button aria-pressed={intervalle === 2} onClick={() => setIntervalle(2)}>Une sur deux</button>
        </div></div>
      <div className="champ"><span className="etiquette">Combien de fois</span>
        <div className="choix">
          {[4, 8, 20].map((n) => <button key={n} aria-pressed={repetitions === n} onClick={() => setRepetitions(n)}>{n === 20 ? "Fin du semestre" : `${n} fois`}</button>)}
        </div></div>
      <div className="champ"><span className="etiquette">Aperçu{semaines.length > 12 ? " · 12 premières semaines" : ""}</span>
        <div className="apercu">
          {semaines.slice(0, 12).map((l) => {
            const saute = etat.vacances.includes(l);
            const cf = trouves.some((t) => lundiDe(dateLocaleDe(t.nouveau.debut)) === l);
            const n = copies.filter((c) => lundiDe(dateLocaleDe(c.debut)) === l).length;
            return <div key={l} className={`${saute ? "saute" : ""}${cf ? " conflit" : ""}`}><b>{jourCourt(l)}</b>{saute ? "vacances" : n}</div>;
          })}
        </div></div>
      <p className="t2" style={{ fontSize: "var(--fs-13)" }}>
        {trouves.length
          ? `${trouves.length} conflit${trouves.length > 1 ? "s" : ""} : ${trouves.slice(0, 2).map((t) => `${t.nouveau.titre} le ${jourCourt(dateLocaleDe(t.nouveau.debut))}`).join(" ; ")}${trouves.length > 2 ? "…" : ""}. Les deux seront gardés, tu choisiras ensuite.`
          : "Aucun conflit. Les vacances sont sautées."}
      </p>
      <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: "var(--sp-2)" }}>
        <button className="btn principal" style={{ height: 38 }} disabled={!copies.length}
          onClick={() => { envoyer({ type: "maj_creneaux", creneaux: origines }); envoyer({ type: "ajouter_creneaux", creneaux: copies }); valide(); }}>
          Répéter ({copies.length} créneaux)
        </button>
        <button className="btn discret" onClick={fermer}>Annuler</button>
      </div>
    </aside>
  );
}

/* ---------- Créer une vue : un nom et des espaces, rien d'autre ---------- */

function DialogueVue({ fermer, creee }: { fermer: () => void; creee: (id: string) => void }) {
  const { etat, envoyer } = useEtat();
  const [nom, setNom] = useState("");
  const [ids, setIds] = useState<Set<string>>(new Set());
  const ok = nom.trim() && ids.size > 0;
  return (
    <div className="voile" onClick={(e) => { if (e.target === e.currentTarget) fermer(); }}>
      <form className="dialogue" role="dialog" aria-label="Nouvelle vue"
        onSubmit={(e) => { e.preventDefault(); if (!ok) return; const id = nouvelId(); envoyer({ type: "creer_vue", vue: { id, nom: nom.trim(), espaceIds: [...ids] } }); creee(id); }}>
        <h2>Nouvelle vue</h2>
        <p className="t2" style={{ fontSize: "var(--fs-13)", marginTop: -8 }}>Un filtre du Planning. Tes créneaux restent rangés dans leurs espaces.</p>
        <label className="champ"><span className="etiquette">Nom</span><input autoFocus value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Ex. Sport, Alternance" /></label>
        <div className="coches">
          {etat.espaces.filter((e) => !e.archive).map((e) => (
            <label key={e.id}>
              <input type="checkbox" checked={ids.has(e.id)} onChange={() => { const s = new Set(ids); if (s.has(e.id)) s.delete(e.id); else s.add(e.id); setIds(s); }} />
              <Pastille espace={e} />{e.nom}
            </label>
          ))}
        </div>
        <div className="actions" style={{ marginTop: 0, justifyContent: "flex-end" }}>
          <button type="button" className="btn discret" onClick={fermer}>Annuler</button>
          <button type="submit" className="btn principal" disabled={!ok}>Créer la vue</button>
        </div>
      </form>
    </div>
  );
}

/* ---------- Nouveau créneau ---------- */

function DialogueCreneau({ lundi, fermer }: { lundi: string; fermer: () => void }) {
  const { etat, envoyer } = useEtat();
  const actifs = etat.espaces.filter((e) => !e.archive);
  const [titre, setTitre] = useState("");
  const [espaceId, setEspaceId] = useState(actifs[0]?.id ?? "");
  const [jour, setJour] = useState(dateLocale() >= lundi && dateLocale() <= ajouterJours(lundi, 6) ? dateLocale() : lundi);
  const [debut, setDebut] = useState("14:00");
  const [fin, setFin] = useState("15:00");
  const ok = titre.trim() && fin > debut;
  return (
    <div className="voile" onClick={(e) => { if (e.target === e.currentTarget) fermer(); }}>
      <form className="dialogue" role="dialog" aria-label="Nouveau créneau"
        onSubmit={(e) => {
          e.preventDefault();
          if (!ok) return;
          const esp = actifs.find((x) => x.id === espaceId);
          envoyer({ type: "ajouter_creneaux", creneaux: [{
            id: nouvelId(), titre: titre.trim(), debut: isoLocal(jour, debut), fin: isoLocal(jour, fin),
            type: esp && estActivite(esp) ? "activite" : "cours", sourceId: "manuel", ...(esp ? { espaceId: esp.id } : {}),
          }] });
          fermer();
        }}>
        <h2>Nouveau créneau</h2>
        <label className="champ"><span className="etiquette">Titre</span><input autoFocus value={titre} onChange={(e) => setTitre(e.target.value)} placeholder="Ex. Révision réseaux" /></label>
        <label className="champ"><span className="etiquette">Espace</span>
          <select value={espaceId} onChange={(e) => setEspaceId(e.target.value)}>{actifs.map((e) => <option key={e.id} value={e.id}>{e.nom}</option>)}</select></label>
        <label className="champ"><span className="etiquette">Jour</span>
          <select value={jour} onChange={(e) => setJour(e.target.value)}>{joursDeLaSemaine(lundi).map((j) => <option key={j} value={j}>{jourAbrege(j)} {jourCourt(j)}</option>)}</select></label>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "var(--sp-3)" }}>
          <label className="champ"><span className="etiquette">Début</span><input type="time" step={900} value={debut} onChange={(e) => setDebut(e.target.value)} /></label>
          <label className="champ"><span className="etiquette">Fin</span><input type="time" step={900} value={fin} onChange={(e) => setFin(e.target.value)} /></label>
        </div>
        <div className="actions" style={{ marginTop: 0, justifyContent: "flex-end" }}>
          <button type="button" className="btn discret" onClick={fermer}>Annuler</button>
          <button type="submit" className="btn principal" disabled={!ok}>Ajouter</button>
        </div>
      </form>
    </div>
  );
}
