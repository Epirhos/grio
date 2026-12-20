/**
 * « Ce que je sais » (P7, J29, ADR 0026) : maîtrise par notion (une note), jamais le temps passé.
 * États en mots, teintes neutres ; projection en fourchette avant un contrôle ; régularité cachée par défaut.
 */
import { useMemo, useState } from "react";
import { bilanMaitrise, estEvaluation, projectionControle, regularite, titreDeNote, type Compte, type EtatNotion } from "@grio/core";
import { useEtat } from "../etat/magasin";
import { useMemoire, type CarteApp } from "../etat/memoire";
import { Pastille } from "../composants/communs";
import { dateLocaleDe } from "../donnees/temps";
import type { Aller } from "../navigation";

const MOT: Record<EtatNotion, string> = { acquis: "Acquis", fragile: "Fragile", a_apprendre: "À apprendre", peu: "Peu de cartes" };
const CLE_REG = "grio.regularite";
const pl = (n: number, s: string, p = `${s}s`) => `${n} ${n > 1 ? p : s}`;

function Barre({ c }: { c: Compte }) {
  return (
    <div className="barre-maitrise" role="img" aria-label={`${c.acquis} acquises, ${c.fragile} fragiles, ${c.neuf} à apprendre`}>
      {c.acquis > 0 && <span className="seg acquis" style={{ flexGrow: c.acquis }} />}
      {c.fragile > 0 && <span className="seg fragile" style={{ flexGrow: c.fragile }} />}
      {c.neuf > 0 && <span className="seg neuf" style={{ flexGrow: c.neuf }} />}
    </div>
  );
}

const phrase = (c: Compte) => [c.acquis && pl(c.acquis, "acquise"), c.fragile && pl(c.fragile, "fragile"), c.neuf && `${c.neuf} à apprendre`].filter(Boolean).join(" · ");

/** Section repliable. `espaceId` : limitée à un cours (page du cours). */
export function CeQueJeSais({ espaceId, aller, reviser, ouvert = false }: { espaceId?: string; aller: Aller; reviser?: (cartes: CarteApp[]) => void; ouvert?: boolean }) {
  const { etat } = useEtat();
  const { cartes, etats, journal } = useMemoire();
  const [voirReg, setVoirReg] = useState(() => localStorage.getItem(CLE_REG) === "1");
  const maintenant = Date.now();
  const miennes = useMemo(() => (espaceId ? cartes.filter((c) => c.espaceId === espaceId) : cartes), [cartes, espaceId]);
  const { notions, cours } = useMemo(() => bilanMaitrise(miennes, etats, maintenant), [miennes, etats]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!miennes.length) return null;

  const espace = (id: string) => etat.espaces.find((e) => e.id === id);
  const note = (id: string) => etat.notes.find((n) => n.id === id);
  const listeCours = [...cours.entries()].filter(([k]) => k).sort((a, b) => b[1].total - a[1].total);
  const total = [...cours.values()].reduce((s, c) => ({ acquis: s.acquis + c.acquis, fragile: s.fragile + c.fragile, neuf: s.neuf + c.neuf, total: s.total + c.total, revues: s.revues + c.revues }), { acquis: 0, fragile: 0, neuf: 0, total: 0, revues: 0 });

  // Prochaine évaluation par cours : fourchette honnête.
  const projections = listeCours.flatMap(([id]) => {
    const t = etat.taches.filter((x) => x.espaceId === id && x.echeance && x.etat !== "fait" && x.etat !== "abandonne" && estEvaluation(x.titre) && Date.parse(x.echeance) > maintenant)
      .sort((a, b) => a.echeance!.localeCompare(b.echeance!))[0];
    if (!t) return [];
    const p = projectionControle(miennes.filter((c) => c.espaceId === id), etats, maintenant, Date.parse(t.echeance!));
    return p ? [{ t, p }] : [];
  });
  const jours = regularite(journal.map((j) => j.date), new Date(), (d) => dateLocaleDe(d.toISOString()));
  const aTravailler = notions.filter((n) => n.etat !== "acquis").slice(0, 8);

  return (
    <details className="bloc ce-que-je-sais" open={ouvert}>
      <summary><span className="etiquette">Ce que je sais</span><span className="t3">{phrase(total)}</span></summary>
      {!espaceId && listeCours.length > 1 && (
        <div className="lignes">
          {listeCours.map(([id, c]) => (
            <div key={id} className="ligne cours-maitrise">
              <span className="titre"><Pastille espace={espace(id)} />{espace(id)?.nom ?? "Sans cours"}</span>
              <Barre c={c} />
              <span className="t3 fin">{phrase(c)}</span>
            </div>
          ))}
        </div>
      )}
      {(espaceId || listeCours.length <= 1) && <Barre c={total} />}
      {projections.map(({ t, p }) => (
        <p key={t.id} className="projection">
          {t.titre}, {new Date(t.echeance!).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })} : entre {p.bas} et {p.haut} cartes solides le jour J.
          {p.haut > p.bas ? ` Tes révisions prévues font la différence pour ${pl(p.haut - p.bas, "carte")}.` : ""}
        </p>
      ))}
      {aTravailler.length > 0 && (
        <div className="lignes">
          <span className="etiquette">À consolider</span>
          {aTravailler.map((n) => (
            <div key={n.noteId} className="ligne notion-maitrise">
              <button className="lien titre" onClick={() => aller({ nom: "note", id: n.noteId })}>{note(n.noteId) ? titreDeNote(note(n.noteId)!) : "Note"}</button>
              <span className={`etat-notion ${n.etat}`}>{MOT[n.etat]}</span>
              <span className="t3">{pl(n.total, "carte")}</span>
              {reviser && <button className="btn discret" onClick={() => reviser(miennes.filter((c) => c.noteId === n.noteId))}>Réviser ces cartes</button>}
            </div>
          ))}
        </div>
      )}
      <p className="t3 regularite">
        {voirReg ? <>Révisé {pl(jours, "jour")} ces 7 derniers jours. <button className="lien" onClick={() => { localStorage.removeItem(CLE_REG); setVoirReg(false); }}>Masquer</button></>
          : <button className="lien" onClick={() => { localStorage.setItem(CLE_REG, "1"); setVoirReg(true); }}>Afficher ma régularité</button>}
      </p>
    </details>
  );
}
