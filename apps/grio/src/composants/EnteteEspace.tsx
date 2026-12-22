/**
 * En-tête d'un cours ou d'une activité, modifiable sur place :
 * - le nom se modifie en le touchant ;
 * - la pastille ouvre le nuancier (12 teintes) ;
 * - « ··· » : passer en cours/activité, archiver, supprimer (si vide) ;
 * - activité : objectif en phrase, « fois » ou « heures » par semaine (mesurés via le Planning).
 */
import { useEffect, useRef, useState } from "react";
import { DialogueExport } from "../export/DialogueExport";
import { Ban, MoreHorizontal, Plus, SmilePlus } from "lucide-react";
import { estPresence, type Espace } from "@grio/core";
import { useEtat } from "../etat/magasin";
import { COULEURS, estActivite } from "../etat/types";
import { Pastille, varCouleur } from "./communs";
import { ICONES, IconeEspace, iconeDe } from "./icones";
import { TrameEspace } from "./Trame";
import { useApparence } from "./Apparence";
import { annoncer } from "./Annonce";

const NOMS_COULEURS: Record<(typeof COULEURS)[number], string> = {
  blue: "Bleu", amber: "Ambre", green: "Vert", rose: "Rose", violet: "Violet", teal: "Sarcelle",
  orange: "Orange", indigo: "Indigo", lime: "Citron vert", fuchsia: "Fuchsia", cyan: "Cyan", slate: "Ardoise",
};

/** Ferme un panneau quand on touche ailleurs ou qu'on appuie sur Échap. */
function useFermeture(ouvert: boolean, fermer: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ouvert) return;
    const dehors = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) fermer(); };
    const echap = (e: KeyboardEvent) => { if (e.key === "Escape") fermer(); };
    document.addEventListener("pointerdown", dehors);
    document.addEventListener("keydown", echap);
    return () => { document.removeEventListener("pointerdown", dehors); document.removeEventListener("keydown", echap); };
  }, [ouvert, fermer]);
  return ref;
}

export function EnteteEspace({ e, nouvelleNote, apresSuppression }: { e: Espace; nouvelleNote: () => void; apresSuppression: () => void }) {
  const { etat, envoyer } = useEtat();
  const [nom, setNom] = useState(e.nom);
  const [nuancier, setNuancier] = useState(false);
  const [icones, setIcones] = useState(false);
  const apparence = useApparence();
  const [menu, setMenu] = useState(false);
  const [exporter, setExport] = useState(false);
  const [confirmer, setConfirmer] = useState(false);
  useEffect(() => setNom(e.nom), [e.id, e.nom]);
  const refNuancier = useFermeture(nuancier, () => setNuancier(false));
  const refIcones = useFermeture(icones, () => setIcones(false));
  const refMenu = useFermeture(menu, () => { setMenu(false); setConfirmer(false); });

  const activite = estActivite(e);
  const utilise = etat.notes.some((n) => n.espaceId === e.id) || etat.creneaux.some((c) => c.espaceId === e.id) || etat.taches.some((t) => t.espaceId === e.id);
  const valider = () => {
    const n = nom.trim();
    if (!n) setNom(e.nom);
    else if (n !== e.nom) envoyer({ type: "maj_espace", id: e.id, modif: { nom: n } });
  };

  return (
    <>
    <div className="couverture-espace" aria-hidden="true"><TrameEspace identite={apparence.identite} affichage={apparence.affichage} espace={e} cellule={4} /></div>
    <div className="entete entete-espace">
      <div className="ancre" ref={refNuancier}>
        <button className="pastille-bouton" onClick={() => setNuancier(!nuancier)} aria-label="Changer la couleur" aria-expanded={nuancier}>
          <Pastille espace={e} />
        </button>
        {nuancier && (
          <div className="flottant nuancier" role="radiogroup" aria-label="Couleur">
            {COULEURS.map((c) => (
              <button key={c} role="radio" aria-checked={e.couleur === c} aria-label={NOMS_COULEURS[c]} title={NOMS_COULEURS[c]}
                className={activite ? "anneau" : ""} style={varCouleur(c)}
                onClick={() => { envoyer({ type: "maj_espace", id: e.id, modif: { couleur: c } }); setNuancier(false); }} />
            ))}
          </div>
        )}
      </div>
      <div className="ancre" ref={refIcones}>
        <button className="btn icone discret choix-icone" onClick={() => setIcones(!icones)} aria-label={e.icone ? `Icône : ${iconeDe(e.icone)?.nom ?? ""}. Changer l'icône` : "Choisir une icône"} aria-expanded={icones} title="Icône">
          {e.icone ? <IconeEspace id={e.icone} className="ico" /> : <SmilePlus className="ico" />}
        </button>
        {icones && (
          <div className="flottant grille-icones" role="radiogroup" aria-label="Icône">
            <button role="radio" aria-checked={!e.icone} aria-label="Aucune icône" title="Aucune" onClick={() => { { const { icone: _i, ...reste } = e; envoyer({ type: "remplacer_espace", espace: reste }); } setIcones(false); }}><Ban className="ico" /></button>
            {ICONES.map((i) => (
              <button key={i.id} role="radio" aria-checked={e.icone === i.id} aria-label={i.nom} title={i.nom} onClick={() => { envoyer({ type: "maj_espace", id: e.id, modif: { icone: i.id } }); setIcones(false); }}><i.C className="ico" /></button>
            ))}
          </div>
        )}
      </div>
      <input className="titre-espace" value={nom} aria-label="Nom" onChange={(ev) => setNom(ev.target.value)} onBlur={valider}
        onKeyDown={(ev) => { if (ev.key === "Enter") (ev.target as HTMLInputElement).blur(); if (ev.key === "Escape") { setNom(e.nom); (ev.target as HTMLInputElement).blur(); } }} />
      <div className="droite">
        <button className="btn" onClick={nouvelleNote}><Plus className="ico" />Nouvelle note</button>
        <div className="ancre" ref={refMenu}>
          <button className="btn icone discret" onClick={() => setMenu(!menu)} aria-label="Plus d'actions" aria-expanded={menu}><MoreHorizontal className="ico" /></button>
          {menu && (
            <div className="flottant menu" role="menu">
              <button role="menuitem" onClick={() => { setExport(true); setMenu(false); }}>Exporter le cours…</button>
              {activite && <button role="menuitem" onClick={() => {
                // Désactiver ne supprime rien : les publications reviennent si on réactive.
                const { publications: _p, objectif, ...reste } = e;
                const garde: Espace = objectif && objectif.unite !== "publications" ? { ...reste, objectif } : reste;
                envoyer(e.publications ? { type: "remplacer_espace", espace: garde } : { type: "maj_espace", id: e.id, modif: { publications: true } });
                setMenu(false);
              }}>{e.publications ? "Ne plus suivre de publications" : "Suivre des publications"}</button>}
              {activite && <button role="menuitem" onClick={() => { envoyer({ type: "maj_espace", id: e.id, modif: { presence: !estPresence({ type: "activite", titre: e.nom }, e) } }); setMenu(false); }}>
                {estPresence({ type: "activite", titre: e.nom }, e) ? "À démarrer (sport, écriture…)" : "On y est sur place (travail, stage…)"}
              </button>}
              {activite && !etat.espaces.some((x) => x.parentId === e.id) && (
                <label className="menu-ranger">Ranger sous
                  <select value={e.parentId ?? ""} onChange={(ev) => {
                    const v = ev.target.value;
                    if (v) envoyer({ type: "maj_espace", id: e.id, modif: { parentId: v } });
                    else { const { parentId: _p, ...reste } = e; envoyer({ type: "remplacer_espace", espace: reste }); }
                    setMenu(false);
                  }}>
                    <option value="">Aucune activité</option>
                    {etat.espaces.filter((x) => x.id !== e.id && !x.archive && x.type !== "matiere" && !x.parentId).map((x) => <option key={x.id} value={x.id}>{x.nom}</option>)}
                  </select>
                </label>
              )}
              <button role="menuitem" onClick={() => { envoyer({ type: "maj_espace", id: e.id, modif: { type: activite ? "matiere" : "activite" } }); setMenu(false); }}>
                {activite ? "Passer en cours" : "Passer en activité"}
              </button>
              <button role="menuitem" onClick={() => {
                envoyer({ type: "maj_espace", id: e.id, modif: { archive: !e.archive } });
                annoncer(e.archive ? `« ${e.nom} » est de retour.` : `« ${e.nom} » archivé : masqué, rien n'est perdu.`);
                setMenu(false);
              }}>{e.archive ? "Restaurer" : "Archiver"}</button>
              {utilise ? (
                <p className="aide">Supprimer : seulement un espace vide. Archive-le plutôt, rien ne sera perdu.</p>
              ) : confirmer ? (
                <button role="menuitem" className="danger-doux" onClick={() => { envoyer({ type: "supprimer_espace", id: e.id }); apresSuppression(); }}>Confirmer la suppression</button>
              ) : <button role="menuitem" onClick={() => setConfirmer(true)}>Supprimer</button>}
            </div>
          )}
        </div>
      </div>
      {exporter && (
        <DialogueExport cours={e.nom} fermer={() => setExport(false)}
          notes={etat.notes.filter((n) => n.espaceId === e.id && (n.titre.trim() || n.texte.trim())).sort((a, b) => (a.creeLe ?? a.modifieLe).localeCompare(b.creeLe ?? b.modifieLe))} />
      )}
    </div>
    </>
  );
}

/** Objectif d'une activité, sous forme de phrase. Rien n'est affiché tant qu'on n'en veut pas. */
export function ObjectifPhrase({ e, fait, cours = false }: { e: Espace; fait: number | null; cours?: boolean }) {
  const { envoyer } = useEtat();
  const [ouvert, setOuvert] = useState(false);
  const o = e.objectif;
  const heures = o?.unite === "minutes";
  const mots = o?.unite === "mots";
  const pubs = o?.unite === "publications";
  const valeur = o ? (heures ? o.valeur / 60 : o.valeur) : 0;

  const fixer = (v: number, unite: "seances" | "minutes" | "mots" | "publications") => {
    if (!(v > 0)) return;
    const valeurStockee = unite === "minutes" ? Math.round(v * 60) : Math.round(v);
    envoyer({ type: "maj_espace", id: e.id, modif: { objectif: { unite, valeur: valeurStockee } } });
  };
  const uniteActuelle = pubs ? "publications" : mots ? "mots" : heures ? "minutes" : "seances";

  if (!o && !ouvert) {
    // Pour un cours (mémoire, dissertation), seul l'objectif en mots a du sens.
    return <button className="btn discret objectif-ajout" onClick={() => { setOuvert(true); if (cours) fixer(2000, "mots"); else fixer(3, "seances"); }}>{cours ? "Fixer un objectif d'écriture par semaine" : "Fixer un objectif par semaine"}</button>;
  }
  if (!o) return null;
  const progres = fait === null ? "" : pubs ? `${fait} sur ${valeur} publiée${valeur > 1 ? "s" : ""} cette semaine` : mots ? `${fait.toLocaleString("fr-FR")} sur ${valeur.toLocaleString("fr-FR")} écrits en focus cette semaine` : heures ? `${String(Math.round((fait / 60) * 10) / 10).replace(".", ",")} h sur ${String(valeur).replace(".", ",")} h cette semaine` : `${fait} sur ${valeur} cette semaine`;
  return (
    <div className="objectif-phrase">
      <span>{pubs ? "Je veux publier" : mots ? "Je veux écrire" : heures ? "Je veux y passer" : "Je veux en faire"}</span>
      <input type="number" min={mots ? 100 : heures ? 0.5 : 1} step={mots ? 100 : heures ? 0.5 : 1} inputMode="decimal" value={valeur} aria-label="Valeur de l'objectif"
        onChange={(ev) => fixer(Number(ev.target.value), uniteActuelle)} />
      <span className="choix" role="group" aria-label="Unité">
        {!cours && <button type="button" aria-pressed={uniteActuelle === "seances"} onClick={() => fixer(3, "seances")}>fois</button>}
        {!cours && <button type="button" aria-pressed={heures} onClick={() => fixer(2, "minutes")}>heures</button>}
        <button type="button" aria-pressed={mots} onClick={() => fixer(mots ? valeur : 2000, "mots")}>mots</button>
        {/* Jamais proposé par défaut : seulement si l'activité suit des publications. */}
        {!cours && e.publications && <button type="button" aria-pressed={pubs} onClick={() => fixer(pubs ? valeur : 1, "publications")}>publications</button>}
      </span>
      <span>par semaine.</span>
      {progres && <span className="t3">{progres}</span>}
      <button className="btn discret" onClick={() => { const { objectif: _o, ...reste } = e; envoyer({ type: "remplacer_espace", espace: reste }); setOuvert(false); }}>Retirer</button>
    </div>
  );
}
