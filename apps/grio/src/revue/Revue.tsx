/**
 * Revue de la semaine (C3, J23, ADR 0020) : d'abord ce qui est fait, puis ce qui est
 * à replacer, puis la semaine suivante. Chaque section se suffit à elle-même ;
 * tout geste s'annule. Rien n'est partagé, rien ne sort de l'appareil.
 */
import { useEffect, useMemo, useState, type ReactElement } from "react";
import { CalendarCheck, Check, ChevronRight } from "lucide-react";
import {
  ajouterJours, bilanSemaine, changement, inverser, laisserTomber, LIGNES_A_REPLACER, semaineARevoir, siAlorsValide,
  LONGUEUR_MAX_SI_ALORS, appliquerSemainesTypes, modeleSuivant, type BilanSemaine, type JourSemaine, type Tache,
} from "@grio/core";
import { nouvelId, useEtat } from "../etat/magasin";
import { dateLocale, dateLocaleDe, decalageLocal, heureCourte, isoLocal, jourAbrege, jourCourt } from "../donnees/temps";
import { annoncer } from "../composants/Annonce";
import { Pastille } from "../composants/communs";
import { echeanceLisible } from "../composants/TacheLigne";
import { demandePlacement, type Aller } from "../navigation";
import { ecrireRevue, fermerSemaine, lireRevue } from "./reglages";

const JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
const heures = (m: number) => {
  const h = Math.round((m / 60) * 10) / 10;
  return `${String(h).replace(".", ",")} h`;
};

/** Semaine à revoir maintenant, si elle n'a pas déjà été close. Suit les changements de réglage. */
export function useSemaineARevoir(): string | null {
  const [, maj] = useState(0);
  useEffect(() => {
    const f = () => maj((n) => n + 1);
    window.addEventListener("grio:revue", f);
    const id = window.setInterval(f, 5 * 60_000);
    return () => { window.removeEventListener("grio:revue", f); window.clearInterval(id); };
  }, []);
  const r = lireRevue();
  const maintenant = new Date();
  const lundi = semaineARevoir(dateLocale(maintenant), heureCourte(maintenant.toISOString()), r);
  return lundi && !r.closes.includes(lundi) ? lundi : null;
}

export function useBilan(lundi: string): BilanSemaine {
  const { etat } = useEtat();
  return useMemo(() => bilanSemaine({
    lundi, maintenant: new Date().toISOString(), taches: etat.taches, creneaux: etat.creneaux, espaces: etat.espaces,
    notes: etat.notes, revisions: (etat.journal ?? []).map((e) => e.date), jourLocal: dateLocaleDe, nouvelId, decalage: decalageLocal, ecritures: etat.ecritures ?? [], publications: etat.publications ?? [],
  }), [lundi, etat.taches, etat.creneaux, etat.espaces, etat.notes, etat.journal, etat.ecritures, etat.publications]);
}

/** Carte calme en tête d'Aujourd'hui. */
export function CarteRevue({ lundi, ouvrir }: { lundi: string; ouvrir: () => void }) {
  return (
    <section className="bloc carte-revue">
      <CalendarCheck className="ico" />
      <div className="texte">
        <strong>Revue de la semaine</strong>
        <span className="t3">Quelques minutes : ce qui est fait, ce qui est à replacer, la semaine qui vient.</span>
      </div>
      <span className="actions">
        <button className="btn principal" onClick={ouvrir}>Commencer</button>
        <button className="btn discret" onClick={() => fermerSemaine(lundi)}>Pas cette semaine</button>
      </span>
    </section>
  );
}

type Section = "fait" | "replacer" | "suivante";

export function Revue({ lundi, fermer, aller }: { lundi: string; fermer: () => void; aller: Aller }) {
  const { etat, envoyer } = useEtat();
  const b = useBilan(lundi);
  const compact = typeof window !== "undefined" && window.matchMedia?.("(max-width:699px)").matches;
  const [etape, setEtape] = useState<Section>("fait");
  const [toutVoir, setToutVoir] = useState(false);
  const [deplace, setDeplace] = useState<string | null>(null);
  const [reflexion, setReflexion] = useState("");
  const espace = (id?: string) => etat.espaces.find((e) => e.id === id);
  const suivant = ajouterJours(lundi, 7);
  const titreSemaine = `semaine du ${jourCourt(lundi)}`;

  // Tâche clé pour la ligne « si… alors » : la première échéance de la semaine suivante.
  const cle = b.aVenir[0];
  const [siAlors, setSiAlors] = useState(cle?.siAlors ?? "");

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") fermer(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [fermer]);

  const majTache = (t: Tache, champs: Record<string, unknown>, texte: string) => {
    const avant = Object.fromEntries(Object.keys(champs).map((k) => [k, (t as unknown as Record<string, unknown>)[k] ?? null]));
    envoyer({ type: "maj_tache", id: t.id, champs });
    annoncer(texte, { libelle: "Annuler", faire: () => envoyer({ type: "maj_tache", id: t.id, champs: avant }) });
  };
  const laisser = (t: Tache) => {
    const avant = { taches: etat.taches, creneaux: etat.creneaux };
    const r = laisserTomber(etat.taches, etat.creneaux, t.id, new Date().toISOString());
    envoyer({ type: "remplacer_taches", taches: r.taches, creneaux: r.creneaux });
    annoncer(`« ${t.titre} » laissée de côté.`, { libelle: "Annuler", faire: () => envoyer({ type: "remplacer_taches", ...avant }) });
  };
  const placer = (t: Tache) => { demandePlacement.id = t.id; fermer(); aller({ nom: "planning" }); };
  // Semaine type à appliquer sur la semaine suivante : l'alternance A/B est devinée (dernière appliquée).
  const modele = modeleSuivant(etat.modeles ?? [], etat.dernierModele?.lundi === suivant ? undefined : etat.dernierModele?.id);
  const avecModele = useMemo(() => modele ? appliquerSemainesTypes({
    modeles: [modele], lundi: suivant, semaines: 1, vacances: etat.vacances, existants: etat.creneaux, nouvelId, decalage: decalageLocal,
  }) : null, [modele, suivant, etat.vacances, etat.creneaux]);
  const appliquerModele = () => {
    if (!modele || !avecModele?.creneaux.length) return;
    const ch = changement("Semaine type", { ajoutes: avecModele.creneaux });
    envoyer({ type: "changer_creneaux", changement: ch });
    envoyer({ type: "modele_applique", id: modele.id, lundi: suivant });
    annoncer(`« ${modele.nom} » appliquée à la semaine du ${jourCourt(suivant)}.`,
      { libelle: "Annuler", faire: () => envoyer({ type: "changer_creneaux", changement: inverser(ch) }) });
  };
  const copierSemaine = () => {
    const ch = changement("Copier la semaine", { ajoutes: b.aCopier });
    envoyer({ type: "changer_creneaux", changement: ch });
    const n = b.aCopier.length;
    annoncer(`${n} créneau${n > 1 ? "x" : ""} copié${n > 1 ? "s" : ""} sur la ${`semaine du ${jourCourt(suivant)}`}.`,
      { libelle: "Annuler", faire: () => envoyer({ type: "changer_creneaux", changement: inverser(ch) }) });
  };

  const terminer = () => {
    if (cle && siAlors.trim() !== (cle.siAlors ?? "") && (siAlors.trim() === "" || siAlorsValide(siAlors))) {
      envoyer({ type: "maj_tache", id: cle.id, champs: { siAlors: siAlors.trim() || null } });
    }
    if (reflexion.trim()) {
      // Espace « Revues » créé à la demande ; la note est privée (jamais lue par l'assistant IA).
      let revues = etat.espaces.find((e) => e.nom === "Revues" && e.type === "activite");
      if (!revues) {
        revues = { id: nouvelId(), nom: "Revues", type: "activite", icone: "notebook-pen" };
        envoyer({ type: "creer_espace", espace: revues });
      }
      const maintenant = new Date().toISOString();
      envoyer({ type: "creer_note", note: {
        id: nouvelId(), titre: `Revue — ${titreSemaine}`, espaceId: revues.id, privee: true,
        texte: `# Revue — ${titreSemaine}\n\n${reflexion.trim()}\n`, creeLe: maintenant, modifieLe: maintenant,
      } });
    }
    fermerSemaine(lundi);
    fermer();
    annoncer("Revue terminée. Bonne semaine !");
  };

  // Publications (J41) : une ligne seulement s'il y a eu des publications, jamais de reproche sinon.
  const suivis = new Set(etat.espaces.filter((e) => e.publications).map((e) => e.id));
  const dansSemaine = (iso: string) => { const j = dateLocaleDe(iso); return j >= lundi && j < suivant; };
  const pubsSuivies = (etat.publications ?? []).filter((p) => suivis.has(p.espaceId));
  const publiees = pubsSuivies.filter((p) => p.etape === "publiee" && p.publieeLe && dansSemaine(p.publieeLe)).length;
  const pretes = pubsSuivies.filter((p) => p.etape === "prete").length;
  const sections: Record<Section, ReactElement> = {
    fait: (
      <section className="section-revue" aria-labelledby="rv-fait">
        <h3 id="rv-fait">Fait cette semaine</h3>
        {b.faites.length + b.revisions + b.notes + publiees === 0 && !b.objectifs.some((o) => o.fait > 0)
          ? <p className="t3">Une semaine calme. Ça arrive, et c'est très bien de faire le point quand même.</p>
          : (
            <>
              <p className="chiffres">
                {b.faites.length > 0 && <span><b>{b.faites.length}</b> tâche{b.faites.length > 1 ? "s" : ""} terminée{b.faites.length > 1 ? "s" : ""}</span>}
                {b.revisions > 0 && <span><b>{b.revisions}</b> carte{b.revisions > 1 ? "s" : ""} révisée{b.revisions > 1 ? "s" : ""}</span>}
                {b.notes > 0 && <span><b>{b.notes}</b> note{b.notes > 1 ? "s" : ""} écrite{b.notes > 1 ? "s" : ""}</span>}
                {publiees > 0 && <span><b>{publiees}</b> publiée{publiees > 1 ? "s" : ""}{pretes > 0 ? `, ${pretes} prête${pretes > 1 ? "s" : ""} pour la suite` : ""}</span>}
              </p>
              {b.faites.length > 0 && <ul className="liste-faites">{b.faites.slice(0, 8).map((t) => <li key={t.id}><Check className="ico" />{t.titre}</li>)}</ul>}
            </>
          )}
        {b.objectifs.length > 0 && (
          <div className="objectifs-revue">
            {b.objectifs.map((o) => {
              const libelle = o.unite === "minutes" ? `${heures(o.fait)} sur ${heures(o.objectif)}` : o.unite === "mots" ? `${o.fait.toLocaleString("fr-FR")} mots sur ${o.objectif.toLocaleString("fr-FR")}` : o.unite === "publications" ? `${o.fait} publiée${o.fait > 1 ? "s" : ""} sur ${o.objectif}` : `${o.fait} sur ${o.objectif}`;
              return (
                <div key={o.espace.id} className="objectif-ligne">
                  <span><Pastille espace={o.espace} />{o.espace.nom}</span>
                  <span className="jauge" aria-hidden="true"><i style={{ width: `${Math.min(100, (o.fait / o.objectif) * 100)}%` }} /></span>
                  <span className="t3">{libelle}</span>
                </div>
              );
            })}
          </div>
        )}
      </section>
    ),
    replacer: (
      <section className="section-revue" aria-labelledby="rv-replacer">
        <h3 id="rv-replacer">À replacer</h3>
        {b.aReplacer.length === 0
          ? <p className="t3">Rien à replacer : tout ce qui arrive a déjà son temps prévu.</p>
          : (
            <div className="lignes">
              {(toutVoir ? b.aReplacer : b.aReplacer.slice(0, LIGNES_A_REPLACER)).map((t) => (
                <div key={t.id} className="ligne ligne-replacer">
                  <span className="titre"><Pastille espace={espace(t.espaceId)} />{t.titre}<span className="t3"> · {echeanceLisible(t)}</span></span>
                  {deplace === t.id ? (
                    <span className="fin">
                      <input type="date" aria-label={`Nouvelle échéance pour ${t.titre}`} min={dateLocale()} defaultValue={dateLocaleDe(t.echeance!)} autoFocus
                        onChange={(e) => { if (e.target.value) { majTache(t, { echeance: isoLocal(e.target.value, heureCourte(t.echeance!)) }, `Échéance de « ${t.titre} » déplacée.`); setDeplace(null); } }} />
                      <button className="btn discret" onClick={() => setDeplace(null)}>Fermer</button>
                    </span>
                  ) : (
                    <span className="fin">
                      <button className="btn" onClick={() => placer(t)}>Placer pour moi</button>
                      <button className="btn discret" onClick={() => setDeplace(t.id)}>Déplacer l'échéance</button>
                      <button className="btn discret" onClick={() => laisser(t)}>Laisser tomber</button>
                    </span>
                  )}
                </div>
              ))}
              {!toutVoir && b.aReplacer.length > LIGNES_A_REPLACER && <button className="btn discret" onClick={() => setToutVoir(true)}>Voir tout ({b.aReplacer.length})</button>}
            </div>
          )}
        {((etat.parking ?? []).length > 0 || etat.notes.some((n) => !n.espaceId)) && (
          <p className="t3 a-trier">
            À trier aussi : {(etat.parking ?? []).length > 0 && <>{(etat.parking ?? []).length} idée{(etat.parking ?? []).length > 1 ? "s" : ""} mise{(etat.parking ?? []).length > 1 ? "s" : ""} de côté (dans Aujourd'hui)</>}
            {(etat.parking ?? []).length > 0 && etat.notes.some((n) => !n.espaceId) && " · "}
            {etat.notes.some((n) => !n.espaceId) && <button className="btn discret" onClick={() => { fermer(); aller({ nom: "classeur", onglet: "notes" }); }}>notes à ranger</button>}
          </p>
        )}
      </section>
    ),
    suivante: (
      <section className="section-revue" aria-labelledby="rv-suivante">
        <h3 id="rv-suivante">{b.premierUsage ? "Préparer ta semaine" : `La semaine du ${jourCourt(suivant)}`}</h3>
        <div className="charge" aria-label="Heures déjà prévues par jour">
          {b.chargeParJour.map((m, i) => (
            <div key={i} className="jour-charge" title={`${JOURS[i]} : ${heures(m)}`}>
              <span className="barre"><i style={{ height: `${Math.min(100, (m / 600) * 100)}%` }} /></span>
              <span className="t3">{jourAbrege(ajouterJours(suivant, i))}</span>
            </div>
          ))}
        </div>
        {b.aVenir.length > 0
          ? <ul className="a-venir">{b.aVenir.map((t) => <li key={t.id}><Pastille espace={espace(t.espaceId)} />{t.titre}<span className="t3"> · {echeanceLisible(t)}</span></li>)}</ul>
          : <p className="t3">Aucune échéance la semaine prochaine.</p>}
        {b.conflits.length > 0 && (
          <p className="t3 conflits-revue">
            {b.conflits.length === 1 ? "Deux créneaux se chevauchent" : `${b.conflits.length} chevauchements`} :{" "}
            {b.conflits.slice(0, 3).map(({ a, b: c }) => `« ${a.titre} » et « ${c.titre} » (${jourAbrege(dateLocaleDe(a.debut))})`).join(" ; ")}.{" "}
            <button className="btn discret" onClick={() => { fermer(); aller({ nom: "planning" }); }}>Voir dans le Planning</button>
          </p>
        )}
        {cle && (
          <label className="si-alors">
            <span className="t3">Pour « {cle.titre} », une ligne facultative :</span>
            <input value={siAlors} maxLength={LONGUEUR_MAX_SI_ALORS} placeholder="Si mardi après le cours, alors 30 min sur le plan"
              onChange={(e) => setSiAlors(e.target.value.replace(/[\r\n]/g, " "))} />
          </label>
        )}
        <div className="actions">
          {modele && avecModele && avecModele.creneaux.length > 0 && <button className="btn principal" onClick={appliquerModele}>Appliquer « {modele.nom} » ({avecModele.creneaux.length})</button>}
          {b.aCopier.length > 0 && <button className={`btn${modele && avecModele?.creneaux.length ? "" : " principal"}`} onClick={copierSemaine}>Copier cette semaine vers la suivante ({b.aCopier.length})</button>}
          {b.premierUsage && <button className="btn principal" onClick={() => { fermer(); aller({ nom: "planning" }); }}>Ouvrir le Planning</button>}
        </div>
      </section>
    ),
  };
  const ordre: Section[] = ["fait", "replacer", "suivante"];
  const i = ordre.indexOf(etape);

  return (
    <div className="voile" onMouseDown={(e) => { if (e.target === e.currentTarget) fermer(); }}>
      <div className="dialogue dialogue-revue" role="dialog" aria-label="Revue de la semaine">
        <div className="entete-revue">
          <h2>Revue de la {titreSemaine}</h2>
          {compact && <span className="t3">{i + 1} / 3</span>}
        </div>
        <div className="corps-revue">
          {compact ? sections[etape] : ordre.map((s) => <div key={s}>{sections[s]}</div>)}
          {(!compact || etape === "suivante") && (
            <label className="reflexion">
              <span className="t3">Ce qui a marché, ce que je change (facultatif, reste privé)</span>
              <textarea rows={2} value={reflexion} onChange={(e) => setReflexion(e.target.value)} />
            </label>
          )}
        </div>
        <div className="pied-revue">
          <button className="btn discret" onClick={fermer}>Plus tard</button>
          {compact && i < 2
            ? <button className="btn principal" onClick={() => setEtape(ordre[i + 1]!)}>Suivant<ChevronRight className="ico" /></button>
            : <button className="btn principal" onClick={terminer}>Terminer la revue</button>}
        </div>
      </div>
    </div>
  );
}

/** Réglage : jour et heure de la revue. */
export function ReglagesRevue() {
  const [r, setR] = useState(lireRevue);
  const poser = (p: Partial<typeof r>) => { const n = { ...r, ...p }; setR(n); ecrireRevue(n); };
  return (
    <div className="reglage-ligne">
      <span>Revue de la semaine</span>
      <span>
        <select aria-label="Jour de la revue" value={r.jour} onChange={(e) => poser({ jour: Number(e.target.value) as JourSemaine })}>
          {JOURS.map((j, k) => <option key={j} value={k}>{j}</option>)}
        </select>{" "}
        <input type="time" aria-label="Heure de la revue" value={r.heure} onChange={(e) => e.target.value && poser({ heure: e.target.value })} />
      </span>
    </div>
  );
}

export let revueOuverte = false;

/** Ouvre la revue d'une semaine depuis n'importe quel écran. */
export const ouvrirRevue = (lundi: string) => window.dispatchEvent(new CustomEvent("grio:ouvrir-revue", { detail: lundi }));

export function HoteRevue({ aller }: { aller: Aller }) {
  const [lundi, setLundi] = useState<string | null>(null);
  useEffect(() => {
    const f = (e: Event) => setLundi((e as CustomEvent<string>).detail);
    window.addEventListener("grio:ouvrir-revue", f);
    return () => window.removeEventListener("grio:ouvrir-revue", f);
  }, []);
  // Un seul dialogue à la fois : les propositions automatiques (rappels) attendent la fin de la revue.
  useEffect(() => { revueOuverte = !!lundi; window.dispatchEvent(new Event("grio:revue-ouverte")); }, [lundi]);
  return lundi ? <Revue lundi={lundi} fermer={() => setLundi(null)} aller={aller} /> : null;
}
