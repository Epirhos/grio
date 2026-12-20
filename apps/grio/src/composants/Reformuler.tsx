/**
 * « Reformule d'abord » (J12, M2) : rappel libre avant de relire. La note est cachée pendant
 * l'écriture (sinon ce n'est plus du rappel) ; ensuite, comparaison honnête et sans IA.
 */
import { useState } from "react";
import { absentesDuResume, notionsDe } from "@grio/core";
import { useEtat } from "../etat/magasin";
import type { NoteBrouillon } from "../etat/types";

const JOUR = 86_400_000;
/** La note sans ses marques Markdown, pour la lire à côté du résumé. */
const lisible = (md: string) => md
  .replace(/^#{1,6}\s+/gm, "").replace(/\*\*([^*]+)\*\*/g, "$1").replace(/(^|\s)[*_]([^*_\n]+)[*_]/g, "$1$2")
  .replace(/\[\[([^\]|]+\|)?([^\]]+)\]\]/g, "$2").replace(/^\s*[-*]\s+/gm, "• ").replace(/^>\s?/gm, "").replace(/\n{3,}/g, "\n\n");
const jourDe = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Grio propose de reformuler si un créneau de ce cours s'est terminé il y a moins de 24 h, une fois par jour. */
export function aProposer(etat: ReturnType<typeof useEtat>["etat"], note: NoteBrouillon, maintenant = new Date()): boolean {
  const e = note.espaceId;
  if (!e || note.texte.trim().length < 120 || etat.reformule?.[e] === jourDe(maintenant)) return false;
  const t = maintenant.getTime();
  return etat.creneaux.some((c) => c.espaceId === e && c.type === "cours" && Date.parse(c.fin) <= t && t - Date.parse(c.fin) < JOUR);
}

export function BandeauReformuler({ note, commencer }: { note: NoteBrouillon; commencer: () => void }) {
  const { envoyer } = useEtat();
  const vu = () => note.espaceId && envoyer({ type: "reformule_proposee", espaceId: note.espaceId, jour: jourDe(new Date()) });
  return (
    <div className="suggestion reformuler">
      <span>Avant de relire : résume ce cours en 3 phrases, sans regarder. C'est ce qui le fixe le mieux.</span>
      <span className="actions">
        <button className="btn principal" onClick={() => { vu(); commencer(); }}>Essayer</button>
        <button className="btn discret" onClick={vu}>Plus tard</button>
      </span>
    </div>
  );
}

export function Reformuler({ note, nomCours, fermer }: { note: NoteBrouillon; nomCours?: string; fermer: () => void }) {
  const { envoyer } = useEtat();
  const [resume, setResume] = useState("");
  const [compare, setCompare] = useState(false);
  const notions = notionsDe(note.texte);
  const manque = compare ? absentesDuResume(resume, notions) : [];

  const garder = () => {
    const date = new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
    const bloc = `> **Ma reformulation (${date})**\n${resume.trim().split(/\n+/).map((l) => `> ${l}`).join("\n")}`;
    envoyer({ type: "maj_note", id: note.id, texte: `${note.texte.replace(/\s+$/, "")}\n\n${bloc}\n` });
    fermer();
  };

  if (!compare) {
    return (
      <div className="reformuler-ecran">
        <span className="etiquette">Reformule d'abord{nomCours ? ` · ${nomCours}` : ""}</span>
        <h1>Qu'est-ce que tu retiens ?</h1>
        <p className="sous-titre">Trois phrases, de mémoire. La note reste cachée tant que tu écris.</p>
        <div className="champ bloc">
          <textarea autoFocus rows={6} value={resume} onChange={(e) => setResume(e.target.value)} aria-label="Ton résumé, de mémoire"
            placeholder="Avec tes mots. Ce n'est pas noté, personne ne le lira." />
        </div>
        <div className="actions">
          <button className="btn principal" disabled={!resume.trim()} onClick={() => setCompare(true)}>Comparer avec ma note</button>
          <button className="btn discret" onClick={fermer}>Annuler</button>
        </div>
      </div>
    );
  }
  return (
    <div className="reformuler-ecran">
      <span className="etiquette">Reformule d'abord{nomCours ? ` · ${nomCours}` : ""}</span>
      <h1>Ton résumé et ta note</h1>
      <div className="comparaison">
        <section><span className="etiquette">De mémoire</span><p className="texte-libre">{resume}</p></section>
        <section><span className="etiquette">Ta note</span><p className="texte-libre note-source">{lisible(note.texte)}</p></section>
      </div>
      {notions.length > 0 && (manque.length
        ? <p className="ecarts">Pas retrouvé mot pour mot : {manque.map((m) => <b key={m}>{m}</b>).reduce<React.ReactNode[]>((a, b, i) => (i ? [...a, ", ", b] : [b]), [])}. <span className="t3">Si tu l'as dit autrement, ça compte : à toi de juger.</span></p>
        : <p className="ecarts">Toutes les notions de ta note sont dans ton résumé.</p>)}
      <div className="actions">
        <button className="btn principal" onClick={garder}>Ajouter à la fin de la note</button>
        <button className="btn discret" onClick={fermer}>Ne pas garder</button>
      </div>
    </div>
  );
}
