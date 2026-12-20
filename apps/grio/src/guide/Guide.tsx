/**
 * Guide (J44, ADR 0041) : catalogue des fonctionnalités, aide contextuelle « ? », raccourcis et gestes.
 * Hors ligne, en français clair, sans aucun suivi de ce qui est consulté.
 * « Essayer » ouvre toujours la démo (bac à sable), jamais les données réelles.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { BookOpenCheck, Compass, Play, Search, X } from "lucide-react";
import { FICHES, GESTES, MOMENTS, RACCOURCIS, VERSION_GUIDE, chercherFiches, fichesDeVue, type Fiche, type Moment, type VueGuide } from "@grio/core";
import { allerVers, lancerDemo } from "../demo/commandes";
import { estBacASable } from "../demo/bacasable";
import type { Route } from "../navigation";

export interface DemandeGuide { vue?: VueGuide; fiche?: string; panneau?: boolean }
export const ouvrirGuide = (d: DemandeGuide = {}) => window.dispatchEvent(new CustomEvent<DemandeGuide>("grio:guide", { detail: d }));

const routeDe = (v: VueGuide | undefined): Route | undefined => {
  switch (v) {
    case "aujourdhui": return { nom: "aujourdhui" };
    case "classeur": case "espace": return { nom: "classeur", onglet: "activites" };
    case "notes": case "note": return { nom: "classeur", onglet: "notes" };
    case "planning": return { nom: "planning" };
    case "reviser": return { nom: "reviser" };
    case "taches": return { nom: "taches" };
    default: return undefined;
  }
};

function essayer(f: Fiche, fermer: () => void) {
  fermer();
  const r = routeDe(f.essai);
  if (estBacASable()) { if (r) allerVers(r); return; }
  lancerDemo(r ? { route: r } : {});
}

function DetailFiche({ f, fermer, titre = "h3" }: { f: Fiche; fermer: () => void; titre?: "h2" | "h3" }) {
  const T = titre;
  return (
    <article className="fiche-guide" id={`fiche-${f.id}`} aria-labelledby={`titre-${f.id}`}>
      <T id={`titre-${f.id}`}>{f.titre}{f.raccourci && <kbd className="kbd">{f.raccourci}</kbd>}</T>
      <p className="resume">{f.resume}</p>
      <ol className="etapes-guide">{f.etapes.map((e, i) => <li key={i}>{e}</li>)}</ol>
      <p className="pourquoi"><b>Pourquoi ça marche.</b> {f.pourquoi}{f.source && <span className="t3"> ({f.source})</span>}</p>
      {f.essai && <button className="btn" onClick={() => essayer(f, fermer)}><Play className="ico" />{estBacASable() ? "Voir dans la démo" : "Essayer dans la démo"}</button>}
    </article>
  );
}

/** Panneau « ? » : les fiches de l'écran courant. */
export function AideContextuelle({ vue, fermer }: { vue: VueGuide; fermer: () => void }) {
  const fiches = fichesDeVue(vue);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.focus(); }, []);
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); fermer(); } };
    window.addEventListener("keydown", f, true);
    return () => window.removeEventListener("keydown", f, true);
  }, [fermer]);
  return (
    <aside className="panneau aide-contextuelle" role="dialog" aria-label="Aide sur cet écran" tabIndex={-1} ref={ref}>
      <div className="entete-simple"><h2>Sur cet écran</h2><button className="btn icone discret" onClick={fermer} aria-label="Fermer l'aide"><X className="ico" /></button></div>
      {fiches.map((f) => <DetailFiche key={f.id} f={f} fermer={fermer} />)}
      <div className="pied-aide">
        <button className="btn" onClick={() => { fermer(); ouvrirGuide({}); }}><BookOpenCheck className="ico" />Tout le guide</button>
        {!estBacASable() && <button className="btn discret" onClick={() => { fermer(); lancerDemo({ visite: true }); }}><Compass className="ico" />Visite guidée</button>}
      </div>
    </aside>
  );
}

/** Le guide complet. */
export function Guide({ fiche, fermer }: { fiche?: string | undefined; fermer: () => void }) {
  const [q, setQ] = useState("");
  const [moment, setMoment] = useState<Moment | "tous">("tous");
  const corps = useRef<HTMLDivElement>(null);
  const trouvees = useMemo(() => chercherFiches(q).filter((f) => moment === "tous" || f.moment === moment), [q, moment]);
  useEffect(() => { if (fiche) setTimeout(() => corps.current?.querySelector(`#fiche-${fiche}`)?.scrollIntoView({ block: "start" }), 30); }, [fiche]);
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); fermer(); } };
    window.addEventListener("keydown", f, true);
    return () => window.removeEventListener("keydown", f, true);
  }, [fermer]);
  return (
    <div className="guide" role="dialog" aria-modal="true" aria-label="Guide de Grio">
      <header className="barre-guide">
        <h2>Guide</h2>
        <label className="recherche-guide"><Search className="ico" aria-hidden="true" /><input type="search" placeholder="Chercher une fonctionnalité" aria-label="Chercher dans le guide" value={q} onChange={(e) => setQ(e.target.value)} autoFocus /></label>
        <button className="btn icone discret" onClick={fermer} aria-label="Fermer le guide"><X className="ico" /></button>
      </header>
      <div className="corps-guide" ref={corps}>
        {!estBacASable() && (
          <section className="demarrer-guide">
            <div>
              <h3>Prise en main en deux minutes</h3>
              <p className="t2">Une visite guidée sur de vrais écrans, avec des données d'exemple. Rien n'est enregistré, tes données restent intactes.</p>
            </div>
            <div className="ligne-boutons">
              <button className="btn principal" onClick={() => { fermer(); lancerDemo({ visite: true }); }}><Compass className="ico" />Lancer la visite guidée</button>
              <button className="btn" onClick={() => { fermer(); lancerDemo({}); }}><Play className="ico" />Explorer la démo librement</button>
            </div>
          </section>
        )}
        <nav className="moments-guide" aria-label="Moments">
          <button aria-pressed={moment === "tous"} onClick={() => setMoment("tous")}>Tout ({FICHES.length})</button>
          {MOMENTS.map((m) => <button key={m.id} aria-pressed={moment === m.id} onClick={() => setMoment(m.id)}>{m.nom}</button>)}
        </nav>
        <div className="fiches-guide">
          {trouvees.map((f) => <DetailFiche key={f.id} f={f} fermer={fermer} />)}
          {!trouvees.length && <p className="vide">Aucune fiche ne correspond. Essaie un autre mot, ou « Tout ».</p>}
        </div>
        <section className="raccourcis-guide" aria-labelledby="titre-raccourcis">
          <h3 id="titre-raccourcis">Raccourcis et gestes</h3>
          <div className="deux-colonnes">
            <dl>{RACCOURCIS.map((r) => <div key={r.touches}><dt><kbd className="kbd">{r.touches}</kbd></dt><dd>{r.action}</dd></div>)}</dl>
            <dl>{GESTES.map((g) => <div key={g.geste}><dt>{g.geste}</dt><dd>{g.action}</dd></div>)}</dl>
          </div>
        </section>
        <p className="t3 version-guide">Guide de Grio {VERSION_GUIDE}. Consultable hors ligne ; Grio ne garde aucune trace de ce que tu lis ici.</p>
      </div>
    </div>
  );
}
