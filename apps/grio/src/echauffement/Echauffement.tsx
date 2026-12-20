/**
 * Échauffement avant un cours (P5, J28, ADR 0025) : 3 questions du cours, non notées,
 * 15 min avant à 5 min après le début du créneau. Rien n'est enregistré, sauf ce que l'élève
 * choisit de garder dans sa note de cours (amorces). Ni statistique ni historique.
 */
import { useEffect, useMemo, useState } from "react";
import { Flame } from "lucide-react";
import { AMORCES, creneauAEchauffer, questionsEchauffement, type Creneau } from "@grio/core";
import { nouvelId, useEtat } from "../etat/magasin";
import { useMemoire } from "../etat/memoire";
import { estActivite } from "../etat/types";
import { TexteFormules } from "../formules/TexteFormules";
import type { Aller } from "../navigation";

const CLE = "grio.echauffement";
/** Interrupteur seul (pas de réglage fin), actif par défaut. */
export const echauffementActif = () => { try { return JSON.parse(localStorage.getItem(CLE) ?? "{}").actif !== false; } catch { return true; } };
export const reglerEchauffement = (actif: boolean) => localStorage.setItem(CLE, JSON.stringify({ actif }));
/** Créneaux passés ou faits : en mémoire de la session seulement (pas d'historique). */
const ecartes = new Set<string>();

function useHorloge(ms: number) {
  const [t, setT] = useState(Date.now());
  useEffect(() => { const i = window.setInterval(() => setT(Date.now()), ms); return () => window.clearInterval(i); }, [ms]);
  return t;
}

/** Créneau de cours à échauffer maintenant, ou undefined. */
export function useEchauffement(): Creneau | undefined {
  const { etat } = useEtat();
  const t = useHorloge(30_000);
  const [, force] = useState(0);
  useEffect(() => { const f = () => force((x) => x + 1); window.addEventListener("grio:echauffement", f); return () => window.removeEventListener("grio:echauffement", f); }, []);
  if (!echauffementActif()) return undefined;
  const estCours = (id: string) => { const e = etat.espaces.find((x) => x.id === id); return !!e && !estActivite(e); };
  return creneauAEchauffer(etat.creneaux.filter((c) => c.type === "cours"), estCours, t, ecartes);
}

const ecarter = (id: string) => { ecartes.add(id); window.dispatchEvent(new Event("grio:echauffement")); };

export function CarteEchauffement({ creneau, ouvrir }: { creneau: Creneau; ouvrir: () => void }) {
  const { etat } = useEtat();
  const nom = etat.espaces.find((e) => e.id === creneau.espaceId)?.nom ?? creneau.titre;
  return (
    <section className="bloc carte-revue carte-echauffement">
      <Flame className="ico" />
      <div className="texte">
        <strong>Échauffement · {nom}</strong>
        <span className="t3">3 questions, 2 minutes, rien n'est noté.</span>
      </div>
      <span className="actions">
        <button className="btn principal" onClick={ouvrir}>Commencer</button>
        <button className="btn discret" onClick={() => ecarter(creneau.id)}>Passer</button>
      </span>
    </section>
  );
}

export function Echauffement({ creneau, fermer, aller }: { creneau: Creneau; fermer: () => void; aller: Aller }) {
  const { etat, envoyer } = useEtat();
  const { cartes, etats } = useMemoire();
  const espaceId = creneau.espaceId!;
  const nom = etat.espaces.find((e) => e.id === espaceId)?.nom ?? creneau.titre;
  // Figées à l'ouverture : la liste ne bouge pas pendant l'échauffement.
  const questions = useMemo(() => {
    const mod = new Map(etat.notes.map((n) => [n.id, n.modifieLe]));
    return questionsEchauffement(cartes, espaceId, (id) => mod.get(id), etats, Date.now());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const amorce = questions.length === 0;
  const total = amorce ? AMORCES.length : questions.length;
  const [i, setI] = useState(0);
  const [vue, setVue] = useState(false);
  // Brouillon de l'élève : jamais écrit sur le disque ni dans un journal (sauf amorces gardées dans la note).
  const [brouillons, setBrouillons] = useState<string[]>(() => Array(total).fill(""));
  const fini = i >= total;

  const terminer = () => { ecarter(creneau.id); fermer(); };
  const noteDeCours = () => {
    const id = nouvelId();
    const maintenant = new Date().toISOString();
    const ecrites = amorce ? AMORCES.map((q, k) => [q, brouillons[k]!.trim()] as const).filter(([, r]) => r) : [];
    const texte = ecrites.length ? `## Avant le cours\n\n${ecrites.map(([q, r]) => `- ${q} ${r.replace(/\s+/g, " ")}`).join("\n")}\n\n` : "";
    envoyer({ type: "creer_note", note: { id, titre: "", texte, modifieLe: maintenant, creeLe: maintenant, espaceId, creneauId: creneau.id } });
    terminer();
    aller({ nom: "note", id });
  };
  const ecrire = (v: string) => setBrouillons((b) => b.map((x, k) => (k === i ? v : x)));

  return (
    <div className="voile" onMouseDown={(e) => { if (e.target === e.currentTarget) terminer(); }}>
      <div className="dialogue dialogue-echauffement" role="dialog" aria-label={`Échauffement ${nom}`}>
        <div className="entete-revue">
          <h2>Échauffement · {nom}</h2>
          {!fini && <span className="t3">{i + 1} / {total}</span>}
        </div>
        {fini ? (
          <>
            <p>Prêt pour le cours.</p>
            {amorce && brouillons.some((b) => b.trim()) && <p className="t3">Tes réponses seront en haut de la note, sous « Avant le cours ».</p>}
          </>
        ) : (
          <>
            <p className="question-echauffement">{amorce ? AMORCES[i] : <TexteFormules texte={questions[i]!.question} />}</p>
            <textarea className="champ" rows={3} value={brouillons[i]} onChange={(e) => ecrire(e.target.value)} autoFocus
              placeholder={amorce ? "Facultatif" : "De mémoire, au clavier ou au stylet (rien n'est enregistré)"} aria-label="Ta réponse" />
            {!amorce && vue && (
              <div className="reponse-echauffement"><span className="etiquette">Dans ta note</span><p><TexteFormules texte={questions[i]!.reponse || "Pas de réponse écrite dans la note."} /></p></div>
            )}
          </>
        )}
        <div className="actions">
          {fini ? (
            <>
              <button className="btn principal" onClick={noteDeCours}>Ouvrir une note de cours</button>
              <button className="btn discret" onClick={terminer}>Fermer</button>
            </>
          ) : (
            <>
              {!amorce && !vue
                ? <button className="btn principal" onClick={() => setVue(true)}>Voir la réponse</button>
                : <button className="btn principal" onClick={() => { setI(i + 1); setVue(false); }}>{i + 1 < total ? "Suivante" : "Terminer"}</button>}
              <button className="btn discret" onClick={terminer}>Passer</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** Hôte : carte sur Aujourd'hui et dialogue. */
export function BlocEchauffement({ aller }: { aller: Aller }) {
  const c = useEchauffement();
  const [ouvert, setOuvert] = useState<Creneau | null>(null);
  return (
    <>
      {c && !ouvert && <CarteEchauffement creneau={c} ouvrir={() => setOuvert(c)} />}
      {ouvert && <Echauffement creneau={ouvert} aller={aller} fermer={() => setOuvert(null)} />}
    </>
  );
}

export function ReglagesEchauffement() {
  const [oui, setOui] = useState(echauffementActif);
  return (
    <label className="interrupteur large">
      <input type="checkbox" checked={oui} onChange={(e) => { setOui(e.target.checked); reglerEchauffement(e.target.checked); window.dispatchEvent(new Event("grio:echauffement")); }} />
      Proposer un échauffement de 3 questions avant chaque cours
    </label>
  );
}
