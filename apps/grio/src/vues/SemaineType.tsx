/**
 * Semaine type (R3, J24, ADR 0021) : enregistrer la semaine affichée, l'appliquer à partir d'un lundi,
 * une sur deux ou en alternance A/B. Créneaux faits main seulement : ceux de l'école arrivent déjà par lien.
 * Une seule action annulable ; pas de lien vivant entre le modèle et les créneaux posés.
 */
import { useMemo, useState } from "react";
import { X } from "lucide-react";
import {
  appliquerSemainesTypes, changement, MODELES_MAX, modeleSuivant, pourModele, versModele,
  type Changement, type Creneau, type ModeleSemaine,
} from "@grio/core";
import { nouvelId, useEtat } from "../etat/magasin";
import { decalageLocal, jourCourt } from "../donnees/temps";
import { annoncer } from "../composants/Annonce";

const pluriel = (n: number, mot: string, motPl = `${mot}s`) => `${n} ${n > 1 ? motPl : mot}`;

/** Phrase d'aperçu, en ton neutre. */
export function phraseApercu(a: { creneaux: unknown[]; doublons: number; conflits: unknown[]; sautees: string[] }) {
  const morceaux = [pluriel(a.creneaux.length, "créneau", "créneaux")];
  if (a.doublons) morceaux.push(`${a.doublons} déjà présent${a.doublons > 1 ? "s" : ""}, ignoré${a.doublons > 1 ? "s" : ""}`);
  if (a.conflits.length) morceaux.push(pluriel(a.conflits.length, "chevauchement"));
  if (a.sautees.length) morceaux.push(`${pluriel(a.sautees.length, "semaine")} de vacances sautée${a.sautees.length > 1 ? "s" : ""}`);
  return morceaux.join(" · ");
}

/** Nom proposé : Semaine A, puis B, C… (le premier libre). */
const nomPropose = (modeles: readonly ModeleSemaine[]) => {
  for (const l of "ABCDEFGH") if (!modeles.some((m) => m.nom === `Semaine ${l}`)) return `Semaine ${l}`;
  return "Ma semaine";
};

export function PanneauSemaineType({ lundi, visibles, selection, fermer, faire }: {
  lundi: string; visibles: Creneau[]; selection: Creneau[]; fermer: () => void; faire: (ch: Changement, texte?: string) => void;
}) {
  const { etat, envoyer } = useEtat();
  const modeles = etat.modeles ?? [];
  const source = (selection.length ? selection : visibles).filter(pourModele);
  const [nom, setNom] = useState(() => nomPropose(modeles));
  const [choisi, setChoisi] = useState<string | null>(() => modeleSuivant(modeles, etat.dernierModele?.id)?.id ?? null);
  const [semaines, setSemaines] = useState(1);
  const [unSurDeux, setUnSurDeux] = useState(false);
  const [alterner, setAlterner] = useState(false);
  const [renomme, setRenomme] = useState<string | null>(null);
  const modele = modeles.find((m) => m.id === choisi);
  const autre = modele && modeles.length > 1 ? modeleSuivant(modeles, modele.id) : undefined;

  const apercu = useMemo(() => modele ? appliquerSemainesTypes({
    modeles: alterner && autre ? [modele, autre] : [modele], lundi, semaines, unSurDeux, vacances: etat.vacances,
    existants: etat.creneaux, nouvelId, decalage: decalageLocal,
  }) : null, [modele, autre, alterner, lundi, semaines, unSurDeux, etat.vacances, etat.creneaux]);

  const enregistrer = (id: string = nouvelId(), n = nom.trim()) => {
    envoyer({ type: "enregistrer_modele", modele: versModele(source, n, id) });
    setChoisi(id);
    annoncer(`« ${n} » enregistrée (${pluriel(source.length, "créneau", "créneaux")}).`);
  };
  const supprimer = (m: ModeleSemaine) => {
    envoyer({ type: "supprimer_modele", id: m.id });
    if (choisi === m.id) setChoisi(null);
    annoncer(`« ${m.nom} » supprimée. Les créneaux déjà posés ne changent pas.`, { libelle: "Annuler", faire: () => envoyer({ type: "enregistrer_modele", modele: m }) });
  };
  const appliquer = () => {
    if (!apercu || !modele || !apercu.creneaux.length) return;
    faire(changement("Semaine type", { ajoutes: apercu.creneaux }), `${phraseApercu(apercu)} ajoutés`);
    const dernier = apercu.plan[apercu.plan.length - 1];
    const idDernier = dernier && autre && dernier.modele === autre.nom && alterner ? autre.id : modele.id;
    if (dernier) envoyer({ type: "modele_applique", id: idDernier, lundi: dernier.lundi });
    fermer();
  };

  return (
    <aside className="panneau panneau-semaine-type" aria-label="Semaine type">
      <div className="entete">
        <div><h2>Semaine type</h2><p className="sous-titre" style={{ fontSize: "var(--fs-13)" }}>Enregistre une semaine, puis remplis les suivantes en un geste.</p></div>
        <div className="droite"><button className="btn icone discret" onClick={fermer} aria-label="Fermer"><X className="ico" /></button></div>
      </div>

      {modeles.length > 0 && (
        <div className="champ"><span className="etiquette">Tes semaines types</span>
          <div className="lignes">
            {modeles.map((m) => (
              <div key={m.id} className={`ligne modele${choisi === m.id ? " choisi" : ""}`}>
                {renomme === m.id ? (
                  <input className="renommer" autoFocus defaultValue={m.nom} maxLength={80} aria-label="Nouveau nom"
                    onKeyDown={(e) => { if (e.key === "Escape") setRenomme(null); if (e.key === "Enter") e.currentTarget.blur(); }}
                    onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== m.nom) envoyer({ type: "enregistrer_modele", modele: { ...m, nom: v } }); setRenomme(null); }} />
                ) : (
                  <button className="titre nu" aria-pressed={choisi === m.id} onClick={() => setChoisi(m.id)}>
                    {m.nom}<span className="t3"> · {pluriel(m.elements.length, "créneau", "créneaux")}</span>
                  </button>
                )}
                <span className="fin">
                  <button className="btn discret" onClick={() => setRenomme(m.id)}>Renommer</button>
                  <button className="btn discret" disabled={!source.length} title="Remplacer par les créneaux faits main de la semaine affichée"
                    onClick={() => enregistrer(m.id, m.nom)}>Mettre à jour</button>
                  <button className="btn discret" onClick={() => supprimer(m)}>Supprimer</button>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {modele && apercu && (
        <div className="champ"><span className="etiquette">Appliquer « {modele.nom} » à partir du {jourCourt(lundi)}</span>
          {autre && (
            <label className="interrupteur large"><input type="checkbox" checked={alterner} onChange={(e) => { setAlterner(e.target.checked); if (e.target.checked && semaines < 2) setSemaines(2); }} />
              Alterner avec « {autre.nom} » (une semaine chacune)</label>
          )}
          <details className="options-semaine-type">
            <summary className="t3">Plus d'options</summary>
            <div className="choix">
              {[1, 2, 4, 8, 16].map((n) => <button key={n} aria-pressed={semaines === n} onClick={() => setSemaines(n)}>{pluriel(n, "semaine")}</button>)}
            </div>
            {!alterner && semaines > 1 && <label className="interrupteur large"><input type="checkbox" checked={unSurDeux} onChange={(e) => setUnSurDeux(e.target.checked)} />Une semaine sur deux</label>}
          </details>
          <p className="t2 apercu-phrase">{phraseApercu(apercu)}.{apercu.conflits.length > 0 && " Les deux seront gardés, tu choisiras ensuite."}</p>
          <button className="btn principal" style={{ height: 38 }} disabled={!apercu.creneaux.length} onClick={appliquer}>
            {apercu.creneaux.length ? `Appliquer (${pluriel(apercu.creneaux.length, "créneau", "créneaux")})` : "Déjà en place"}
          </button>
        </div>
      )}

      {modeles.length < MODELES_MAX && (
        <div className="champ"><span className="etiquette">Enregistrer {selection.length ? "la sélection" : "cette semaine"} comme…</span>
          <div className="rangee-boutons">
            <input className="nom-modele" value={nom} maxLength={80} onChange={(e) => setNom(e.target.value)} aria-label="Nom de la semaine type" />
            <button className={`btn${modeles.length ? "" : " principal"}`} disabled={!source.length || !nom.trim()} onClick={() => { enregistrer(); setNom(nomPropose([...modeles, { id: "", nom: nom.trim(), elements: [] }])); }}>Enregistrer</button>
          </div>
          <p className="t3">{source.length
            ? `${pluriel(source.length, "créneau fait main", "créneaux faits main")}. Les cours importés de l'école ne sont pas copiés : ils arrivent déjà par leur lien.`
            : "Aucun créneau fait main cette semaine : ajoute tes séances (sport, révisions…), puis enregistre."}</p>
        </div>
      )}
    </aside>
  );
}
