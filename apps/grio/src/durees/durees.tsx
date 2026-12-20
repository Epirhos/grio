/**
 * Durées personnelles (P4, J30, ADR 0027). Réglages locaux : facteurs posés à la main, date d'effacement
 * de l'historique, ajustement du planning (désactivé par défaut). Le calcul vit dans `@grio/core`.
 */
import { useEffect, useMemo, useState } from "react";
import {
  APPLIQUER_DES, dureeAjustee, enClair, facteurPour, facteursDurees, NOMS_TYPE, TYPES_TACHE, typeDeTache,
  type FacteurDuree, type Tache, type TypeTache,
} from "@grio/core";
import { useEtat } from "../etat/magasin";

interface ReglagesDurees { manuels: Partial<Record<TypeTache, number>>; depuis: string; ajuster: boolean }
const CLE = "grio.durees";
const lire = (): ReglagesDurees => {
  try { return { manuels: {}, depuis: "", ajuster: false, ...JSON.parse(localStorage.getItem(CLE) ?? "{}") }; }
  catch { return { manuels: {}, depuis: "", ajuster: false }; }
};
const ecrire = (r: ReglagesDurees) => { localStorage.setItem(CLE, JSON.stringify(r)); window.dispatchEvent(new Event("grio:durees")); };

function useReglagesDurees(): ReglagesDurees {
  const [r, setR] = useState(lire);
  useEffect(() => { const f = () => setR(lire()); window.addEventListener("grio:durees", f); return () => window.removeEventListener("grio:durees", f); }, []);
  return r;
}

export function useFacteurs() {
  const { etat } = useEtat();
  const r = useReglagesDurees();
  const facteurs = useMemo(() => facteursDurees(etat.taches, r.manuels, r.depuis), [etat.taches, r.manuels, r.depuis]);
  return { facteurs, reglages: r };
}

/**
 * Minutes à planifier pour une tâche : l'estimation de l'élève, ajustée seulement si l'élève l'a demandé
 * et si le facteur repose sur au moins 5 tâches (ou a été posé à la main).
 */
export function useBesoin() {
  const { facteurs, reglages } = useFacteurs();
  return (t: Pick<Tache, "titre" | "dureeEstimee" | "espaceId" | "typeTache" | "dureeCorrigee">) => {
    const estimee = t.dureeEstimee ?? 60;
    if (!reglages.ajuster || t.dureeCorrigee) return { minutes: estimee, estimee, facteur: undefined as FacteurDuree | undefined };
    const f = facteurPour(t, facteurs);
    const a = f && (f.manuel || f.n >= APPLIQUER_DES) ? dureeAjustee(estimee, f) : null;
    return { minutes: a ?? estimee, estimee, facteur: a ? f : undefined };
  };
}

const virgule = (x: number) => x.toLocaleString("fr-FR", { maximumFractionDigits: 1 });

/** Ligne de proposition sur la fiche : les deux durées en clair, un seul bouton, ignorable. */
export function PropositionDuree({ tache, prevoir }: { tache: Tache; prevoir: (m: number) => void }) {
  const { etat } = useEtat();
  const { facteurs, reglages } = useFacteurs();
  const estimee = tache.dureeEstimee ?? 60;
  const f = facteurPour(tache, facteurs);
  const a = dureeAjustee(estimee, f);
  // Déjà corrigée, ou le planning ajuste déjà : rien à proposer.
  if (!f || !a || a === estimee || tache.dureeCorrigee || reglages.ajuster) return null;
  const type = typeDeTache(tache);
  const cours = tache.espaceId && facteurs[`${tache.espaceId}|${type}`] ? etat.espaces.find((e) => e.id === tache.espaceId)?.nom : undefined;
  return (
    <div className="suggestion proposition-duree">
      <span>
        Tes {NOMS_TYPE[type]}{cours ? ` de ${cours}` : ""} prennent souvent {enClair(a)} pour {enClair(estimee)} prévue{estimee >= 120 ? "s" : ""}.
        <span className="t3"> ×{virgule(f.facteur)}, {f.manuel ? "réglé à la main" : `d'après ${f.n} tâches`}</span>
      </span>
      <button className="btn" onClick={() => prevoir(a)}>Prévoir {enClair(a)}</button>
    </div>
  );
}

export function ChoixType({ tache, changer }: { tache: Tache; changer: (t: TypeTache | null) => void }) {
  const auto = typeDeTache({ titre: tache.titre });
  return (
    <label className="choix-type t3">Type
      <select value={tache.typeTache ?? ""} onChange={(e) => changer((e.target.value || null) as TypeTache | null)}>
        <option value="">Auto · {TYPES_TACHE[auto]}</option>
        {(Object.keys(TYPES_TACHE) as TypeTache[]).map((k) => <option key={k} value={k}>{TYPES_TACHE[k]}</option>)}
      </select>
    </label>
  );
}

const CHOIX_FACTEUR = [0.8, 1, 1.2, 1.5, 2];

export function ReglagesDurees() {
  const { facteurs, reglages: r } = useFacteurs();
  const types = (Object.keys(TYPES_TACHE) as TypeTache[]).filter((k) => facteurs[k]);
  const [efface, setEfface] = useState(false);
  return (
    <div className="reglages-durees">
      <label className="interrupteur large">
        <input type="checkbox" checked={r.ajuster} onChange={(e) => ecrire({ ...r, ajuster: e.target.checked })} />
        Ajuster le planning avec mes durées habituelles
      </label>
      <p className="t3">Grio compare tes durées prévues au temps passé en focus (ou que tu indiques en cochant « fait »). Le planning n'est ajusté qu'à partir de {APPLIQUER_DES} tâches d'un même type.</p>
      {types.length ? (
        <div className="lignes">
          {types.map((k) => {
            const f = facteurs[k]!;
            return (
              <div key={k} className="ligne">
                <span className="titre">{TYPES_TACHE[k]}</span>
                <span className="t3">{f.manuel ? "réglé à la main" : `×${virgule(f.facteur)} · ${f.n} tâches`}</span>
                <select className="fin" aria-label={`Facteur pour ${TYPES_TACHE[k]}`} value={f.manuel ? String(f.facteur) : ""}
                  onChange={(e) => { const m = { ...r.manuels }; if (e.target.value) m[k] = Number(e.target.value); else delete m[k]; ecrire({ ...r, manuels: m }); }}>
                  <option value="">Calcul</option>
                  {CHOIX_FACTEUR.map((x) => <option key={x} value={x}>×{virgule(x)}</option>)}
                </select>
              </div>
            );
          })}
        </div>
      ) : <p className="t3">Pas encore assez de tâches faites (3 d'un même type).</p>}
      <div className="actions">
        {efface ? <span className="t3">Historique effacé : Grio repart des prochaines tâches.</span>
          : <button className="btn discret" onClick={() => { ecrire({ ...r, manuels: {}, depuis: new Date().toISOString() }); setEfface(true); }}>Effacer l'historique des durées</button>}
      </div>
    </div>
  );
}

/** Après « fait », sans temps mesuré : demande au bandeau (la ligne de la tâche peut disparaître). */
export function demanderTempsPasse(t: Pick<Tache, "id" | "titre" | "dureeReelle" | "dureeEstimee">) {
  if (t.dureeReelle || !t.dureeEstimee) return;
  window.dispatchEvent(new CustomEvent("grio:temps-passe", { detail: { id: t.id, titre: t.titre } }));
}

/** Bandeau : une question en une touche, facultative, qui s'efface seule au bout de 12 s. */
export function HoteTempsPasse() {
  const { envoyer } = useEtat();
  const [q, setQ] = useState<{ id: string; titre: string } | null>(null);
  useEffect(() => {
    let m = 0;
    const f = (e: Event) => { setQ((e as CustomEvent<{ id: string; titre: string }>).detail); window.clearTimeout(m); m = window.setTimeout(() => setQ(null), 12_000); };
    window.addEventListener("grio:temps-passe", f);
    return () => { window.removeEventListener("grio:temps-passe", f); window.clearTimeout(m); };
  }, []);
  if (!q) return null;
  return (
    <div className="temps-passe" role="group" aria-label={`Temps passé sur ${q.titre}`}>
      <span>« {q.titre.length > 32 ? `${q.titre.slice(0, 31)}…` : q.titre} » : combien de temps ça t'a pris ?</span>
      {[30, 60, 120].map((m) => <button key={m} className="puce" onClick={() => { envoyer({ type: "maj_tache", id: q.id, champs: { dureeReelle: m } }); setQ(null); }}>{enClair(m)}</button>)}
      <button className="puce discrete" onClick={() => setQ(null)}>Passer</button>
    </div>
  );
}
