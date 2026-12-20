/**
 * Réglages › Apparence (J14, ADR 0012). On personnalise la surface, jamais la structure :
 * logo, nom, police d'interface et navigation ne changent pas.
 */
import { AFFICHAGE_PAR_DEFAUT, AMBIANCES, ENCRES, IDENTITE_PAR_DEFAUT, PAPIERS_DEFAUT, TEINTES, encreDe, type Affichage, type Identite } from "@grio/core";
import { useEtat } from "../etat/magasin";
import { estSombre } from "../etat/apparence";
import { Trame } from "./Trame";

const NOMS_PAPIER: Record<Identite["papier"], string> = { blanc: "Blanc", ligne: "Ligné", quadrille: "Quadrillé", pointille: "Pointillé", seyes: "Seyès" };

export function useApparence(): { identite: Identite; affichage: Affichage } {
  const { etat } = useEtat();
  return {
    identite: etat.identite ?? IDENTITE_PAR_DEFAUT,
    affichage: etat.affichage ?? { ...AFFICHAGE_PAR_DEFAUT, theme: etat.theme === "dark" ? "sombre" : "clair" },
  };
}

/** Choix d'une ambiance prête : encre + trame (identité) et thème + teinte (cet appareil). */
export function ChoixAmbiance({ compact = false }: { compact?: boolean }) {
  const { envoyer } = useEtat();
  const { identite, affichage } = useApparence();
  return (
    <div className={`ambiances${compact ? " compact" : ""}`} role="group" aria-label="Ambiances prêtes">
      {AMBIANCES.map((a) => {
        const choisie = identite.encre === a.encre && identite.graine === a.graine && affichage.theme === a.affichage.theme && affichage.teinte === a.affichage.teinte;
        return (
          <button key={a.id} className="ambiance" aria-pressed={choisie} onClick={() => {
            envoyer({ type: "identite", modif: { encre: a.encre, graine: a.graine }, maintenant: new Date().toISOString() });
            envoyer({ type: "affichage", modif: a.affichage });
          }}>
            <span className="echantillon"><Trame identite={{ ...identite, encre: a.encre, graine: a.graine }} affichage={a.affichage} cellule={2} /></span>
            <span className="nom">{a.nom}</span>
          </button>
        );
      })}
    </div>
  );
}

export function Apparence() {
  const { envoyer } = useEtat();
  const { identite, affichage } = useApparence();
  const ident = (modif: Partial<Omit<Identite, "modifieLe">>) => envoyer({ type: "identite", modif, maintenant: new Date().toISOString() });
  const aff = (modif: Partial<Affichage>) => envoyer({ type: "affichage", modif });
  const sombre = estSombre(affichage);

  return (
    <div className="apparence">
      <div className="carte-trame">
        <Trame identite={identite} affichage={affichage} cellule={2} />
        <div className="legende-trame">
          <b>Ta trame</b>
          <span className="t3">Ton motif, unique. Il te suit sur tes appareils.</span>
          <button className="btn discret" onClick={() => ident({ graine: 1 + Math.floor(Math.random() * 2_000_000_000) })}>Tisser une autre</button>
        </div>
      </div>

      <span className="sous-etiquette">Ambiances prêtes</span>
      <ChoixAmbiance />

      <span className="sous-etiquette">Encre</span>
      <div className="encres" role="radiogroup" aria-label="Encre">
        {ENCRES.map((e) => (
          <button key={e.id} role="radio" aria-checked={identite.encre === e.id} aria-label={e.nom} title={e.nom} onClick={() => ident({ encre: e.id })}>
            <span style={{ background: sombre ? e.sombre.accent : e.clair.accent }} />
          </button>
        ))}
        <span className="t3 nom-encre">{encreDe(identite.encre).nom}</span>
      </div>

      <span className="sous-etiquette">Thème (cet appareil)</span>
      <div className="segments petit" role="group" aria-label="Thème">
        {(["clair", "sombre", "auto"] as const).map((t) => (
          <button key={t} aria-pressed={affichage.theme === t} onClick={() => aff({ theme: t })}>{t === "auto" ? "Automatique" : t === "clair" ? "Clair" : "Sombre"}</button>
        ))}
      </div>

      <span className="sous-etiquette">Teinte des surfaces (cet appareil)</span>
      <div className="segments petit" role="group" aria-label="Teinte des surfaces">
        {TEINTES.map((t) => <button key={t.id} aria-pressed={affichage.teinte === t.id} onClick={() => aff({ teinte: t.id })}>{t.nom}</button>)}
      </div>

      <span className="sous-etiquette">Police des notes</span>
      <div className="polices" role="radiogroup" aria-label="Police des notes">
        {([["inter", "Inter", "Par défaut"], ["literata", "Literata", "Lecture longue"], ["lexend", "Lexend", "Lisibilité accrue"]] as const).map(([id, nom, aide]) => (
          <button key={id} role="radio" aria-checked={identite.police === id} className={`police-${id}`} onClick={() => ident({ police: id })}>
            <span className="exemple">Aa</span><span><b>{nom}</b><span className="t3">{aide}</span></span>
          </button>
        ))}
      </div>

      <span className="sous-etiquette">Papier des nouveaux dessins</span>
      <div className="segments petit" role="group" aria-label="Papier par défaut">
        {PAPIERS_DEFAUT.map((p) => <button key={p} aria-pressed={identite.papier === p} onClick={() => ident({ papier: p })}>{NOMS_PAPIER[p]}</button>)}
      </div>

      <button className="btn discret retablir" onClick={() => {
        envoyer({ type: "identite", modif: { encre: IDENTITE_PAR_DEFAUT.encre, police: IDENTITE_PAR_DEFAUT.police, papier: IDENTITE_PAR_DEFAUT.papier, graine: IDENTITE_PAR_DEFAUT.graine }, maintenant: new Date().toISOString() });
        envoyer({ type: "affichage", modif: AFFICHAGE_PAR_DEFAUT });
      }}>Rétablir l'apparence par défaut</button>
    </div>
  );
}
