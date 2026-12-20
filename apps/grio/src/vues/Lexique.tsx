/**
 * Lexique (J12, N5) : tous les termes définis (« Terme := définition »), par cours.
 * Une définition se corrige dans sa note : ici, on consulte, on masque, on en fait une carte.
 */
import { normaliser, titreDeNote, type Definition } from "@grio/core";
import { useEtat } from "../etat/magasin";
import { useLexique } from "../etat/lexique";
import type { NoteBrouillon } from "../etat/types";
import { Pastille } from "../composants/communs";
import type { Aller } from "../navigation";

export function Lexique({ q, garder, aller }: { q: string; garder: (n: NoteBrouillon) => boolean; aller: Aller }) {
  const { etat, envoyer } = useEtat();
  const lexique = useLexique();
  const masques = new Set(etat.lexiqueMasque ?? []);
  const nq = normaliser(q);
  const note = (id: string) => etat.notes.find((n) => n.id === id);

  const termes = [...lexique.tous]
    .map(([cle, defs]) => [cle, defs.filter((d) => { const n = note(d.noteId); return n && garder(n); })] as const)
    .filter(([cle, defs]) => defs.length && (!nq || cle.includes(nq) || defs.some((d) => normaliser(d.definition).includes(nq))))
    .sort(([a], [b]) => a.localeCompare(b, "fr"));

  if (!lexique.tous.size) {
    return <p className="vide">Ton lexique est vide. Dans une note, sélectionne un terme puis « Définir », ou écris « Terme := définition ». Le terme sera souligné partout où tu l'écris, avec sa définition au survol.</p>;
  }
  if (!termes.length) return <p className="vide">Aucun terme ne correspond.</p>;

  const enCarte = (d: Definition) => {
    const n = note(d.noteId);
    if (!n) return;
    envoyer({ type: "maj_note", id: n.id, texte: `${n.texte.replace(/\s+$/, "")}\n\n? ${d.terme}\n${d.definition}\n` });
  };
  const dejaCarte = (d: Definition) => !!note(d.noteId)?.texte.split("\n").some((l) => normaliser(l.replace(/^\s*\?/, "")) === normaliser(d.terme) && l.trim().startsWith("?"));

  return (
    <div className="lignes lexique">
      {termes.map(([cle, defs]) => (
        <div key={cle} className="ligne terme-lexique">
          <div className="haut">
            <b>{defs[0]!.terme}</b>
            {defs.length > 1 && <span className="t3">{defs.length} définitions</span>}
            <span className="fin">
              <button className="btn discret" aria-pressed={!masques.has(cle)} onClick={() => envoyer({ type: "lexique_masque", cle, masque: !masques.has(cle) })}>
                {masques.has(cle) ? "Souligner à nouveau" : "Ne plus souligner"}
              </button>
            </span>
          </div>
          {defs.map((d, i) => {
            const n = note(d.noteId);
            const e = etat.espaces.find((x) => x.id === n?.espaceId);
            return (
              <div key={i} className="def">
                <p>{d.definition}</p>
                <span className="actions">
                  {n && <button className="btn discret" onClick={() => aller({ nom: "note", id: n.id })}><Pastille espace={e} />{titreDeNote(n)}</button>}
                  {dejaCarte(d) ? <span className="t3">Déjà en carte</span> : <button className="btn discret" onClick={() => enCarte(d)}>Réviser ce terme</button>}
                </span>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
