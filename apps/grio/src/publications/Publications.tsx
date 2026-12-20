/**
 * Publications d'une activité (A3, J41, ADR 0038) : de l'idée à la publication, un rang par compte.
 * Large : colonnes par étape, glisser-déposer ; partout : « Étape suivante » et une fiche au clavier.
 * Aucun réseau social connecté : le lien est gardé en texte, jamais ouvert ni prévisualisé tout seul.
 */
import { useEffect, useRef, useState } from "react";
import { ChevronRight, Plus } from "lucide-react";
import {
  ETAPES, NOM_ETAPE, NOM_TYPE, TYPES_PUBLICATION, etapeSuivante, lienPublication, rangsParCompte, versEtape, jourDuRepere,
  type Espace, type Etape, type Publication, type TypePublication,
} from "@grio/core";
import { nouvelId, useEtat } from "../etat/magasin";
import { dateLocaleDe } from "../donnees/temps";
import type { Aller } from "../navigation";
import { varCouleur } from "../composants/communs";

const jourCourt = (j: string) => new Date(`${j}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" });

export function SectionPublications({ e, aller }: { e: Espace; aller: Aller }) {
  const { etat, envoyer } = useEtat();
  const [titre, setTitre] = useState("");
  const [compte, setCompte] = useState("");
  const [ouverte, setOuverte] = useState<string | null>(null);
  const [survol, setSurvol] = useState<Etape | null>(null);
  const pubs = (etat.publications ?? []).filter((p) => p.espaceId === e.id);
  const comptes = [...new Set(pubs.map((p) => p.compte?.trim()).filter((c): c is string => !!c))];
  const rangs = rangsParCompte(pubs);
  const maj = (p: Publication) => envoyer({ type: "publication_maj", publication: p });
  const deplacer = (id: string, etape: Etape) => { const p = pubs.find((x) => x.id === id); if (p && p.etape !== etape) maj(versEtape(p, etape, new Date().toISOString())); };

  const ajouter = () => {
    const t = titre.trim();
    if (!t) return;
    maj({ id: nouvelId(), espaceId: e.id, titre: t, etape: "idee", creeLe: new Date().toISOString(), ...(compte.trim() ? { compte: compte.trim() } : {}) });
    setTitre("");
  };

  const carte = (p: Publication) => {
    const suivante = etapeSuivante(p.etape);
    return (
      <div key={p.id} className="carte-publication" draggable onDragStart={(ev) => ev.dataTransfer.setData("text/grio-publication", p.id)}>
        <button className="ouvrir" onClick={() => setOuverte(p.id)}>
          <span className="titre">{p.titre}</span>
          <span className="t3 meta">
            {p.type ? NOM_TYPE[p.type] : ""}{p.type && (p.prevueLe || p.publieeLe) ? " · " : ""}
            {p.etape === "publiee" && p.publieeLe ? `publiée le ${jourCourt(dateLocaleDe(p.publieeLe))}` : p.prevueLe ? jourCourt(p.prevueLe) : ""}
          </span>
        </button>
        {suivante && <button className="btn icone discret suivante" onClick={() => deplacer(p.id, suivante)} aria-label={`${p.titre} : passer à « ${NOM_ETAPE[suivante]} »`} title={NOM_ETAPE[suivante]}><ChevronRight className="ico" /></button>}
      </div>
    );
  };

  return (
    <section className="bloc publications" style={varCouleur(e.couleur)}>
      <span className="etiquette">Publications</span>
      <div className="ajout-publication">
        <input value={titre} onChange={(ev) => setTitre(ev.target.value)} onKeyDown={(ev) => ev.key === "Enter" && ajouter()} placeholder="Une idée de publication" aria-label="Titre de la nouvelle publication" maxLength={300} />
        <input value={compte} onChange={(ev) => setCompte(ev.target.value)} onKeyDown={(ev) => ev.key === "Enter" && ajouter()} placeholder="Compte (facultatif)" aria-label="Compte" list={`comptes-${e.id}`} maxLength={80} className="compte" />
        <datalist id={`comptes-${e.id}`}>{comptes.map((c) => <option key={c} value={c} />)}</datalist>
        <button className="btn" onClick={ajouter} disabled={!titre.trim()}><Plus className="ico" />Ajouter</button>
      </div>
      {pubs.length === 0 ? <p className="vide">Note ici tes idées ; elles avancent d'étape en étape jusqu'à « Publiée ».</p> : (
        <div className="tableau-publications" role="table" aria-label="Publications par compte et par étape">
          <div className="ligne-etapes" role="row">
            {rangs.length > 1 || rangs[0]?.compte ? <span role="columnheader" className="compte-entete" /> : null}
            {ETAPES.map((et) => <span key={et} role="columnheader" className="etiquette">{NOM_ETAPE[et]}</span>)}
          </div>
          {rangs.map((r) => (
            <div key={r.compte ?? "-"} className={`rang${rangs.length > 1 || r.compte ? " avec-compte" : ""}`} role="row">
              {(rangs.length > 1 || r.compte) && <span role="rowheader" className="nom-compte">{r.compte ?? "Sans compte"}</span>}
              {ETAPES.map((et) => (
                <div key={et} role="cell" aria-label={NOM_ETAPE[et]} className={`colonne-etape${survol === et ? " survol" : ""}`}
                  onDragOver={(ev) => { ev.preventDefault(); setSurvol(et); }} onDragLeave={() => setSurvol(null)}
                  onDrop={(ev) => { ev.preventDefault(); setSurvol(null); deplacer(ev.dataTransfer.getData("text/grio-publication"), et); }}>
                  <span className="etape-compacte etiquette">{NOM_ETAPE[et]}</span>
                  {r.publications.filter((p) => p.etape === et).map(carte)}
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
      {ouverte && pubs.find((p) => p.id === ouverte) && (
        <FichePublication p={pubs.find((p) => p.id === ouverte)!} comptes={comptes} fermer={() => setOuverte(null)} aller={aller} />
      )}
    </section>
  );
}

function FichePublication({ p, comptes, fermer, aller }: { p: Publication; comptes: string[]; fermer: () => void; aller: Aller }) {
  const { envoyer } = useEtat();
  const [lien, setLien] = useState(p.lien ?? "");
  const [confirmer, setConfirmer] = useState(false);
  const premier = useRef<HTMLInputElement>(null);
  useEffect(() => { premier.current?.focus(); const f = (ev: KeyboardEvent) => ev.key === "Escape" && fermer(); window.addEventListener("keydown", f); return () => window.removeEventListener("keydown", f); }, []);
  const maj = (m: Partial<Publication>, retirer: (keyof Publication)[] = []) => {
    const n = { ...p, ...m } as Record<string, unknown>;
    for (const k of retirer) delete n[k];
    envoyer({ type: "publication_maj", publication: n as unknown as Publication });
  };
  const lienOk = lien.trim() === "" || lienPublication(lien) !== undefined;
  const brouillon = () => {
    if (p.noteId) { aller({ nom: "note", id: p.noteId }); return; }
    const id = nouvelId(), maintenant = new Date().toISOString();
    envoyer({ type: "creer_note", note: { id, titre: p.titre, texte: "", modifieLe: maintenant, creeLe: maintenant, espaceId: p.espaceId } });
    maj({ noteId: id });
    aller({ nom: "note", id });
  };
  return (
    <div className="voile" onClick={fermer}>
      <div className="dialogue fiche-publication" role="dialog" aria-modal="true" aria-label={`Publication : ${p.titre}`} onClick={(ev) => ev.stopPropagation()}>
        <input ref={premier} className="titre-fiche" value={p.titre} maxLength={300} aria-label="Titre" onChange={(ev) => maj({ titre: ev.target.value })} />
        <div className="segments" role="radiogroup" aria-label="Étape">
          {ETAPES.map((et) => <button key={et} role="radio" aria-checked={p.etape === et} onClick={() => envoyer({ type: "publication_maj", publication: versEtape(p, et, new Date().toISOString()) })}>{NOM_ETAPE[et]}</button>)}
        </div>
        <label className="champ">Compte
          <input value={p.compte ?? ""} list="comptes-fiche" maxLength={80} placeholder="Facultatif" onChange={(ev) => ev.target.value.trim() ? maj({ compte: ev.target.value }) : maj({}, ["compte"])} />
          <datalist id="comptes-fiche">{comptes.map((c) => <option key={c} value={c} />)}</datalist>
        </label>
        <label className="champ">Type
          <select value={p.type ?? ""} onChange={(ev) => ev.target.value ? maj({ type: ev.target.value as TypePublication }) : maj({}, ["type"])}>
            <option value="">—</option>
            {TYPES_PUBLICATION.map((t) => <option key={t} value={t}>{NOM_TYPE[t]}</option>)}
          </select>
        </label>
        <label className="champ">Prévue le
          <input type="date" value={p.prevueLe ?? ""} onChange={(ev) => ev.target.value ? maj({ prevueLe: ev.target.value }) : maj({}, ["prevueLe"])} />
        </label>
        <label className="champ">Lien une fois publiée
          <input value={lien} inputMode="url" placeholder="https://…" maxLength={500} aria-invalid={!lienOk}
            onChange={(ev) => setLien(ev.target.value)} onBlur={() => { const l = lienPublication(lien); if (l) maj({ lien: l }); else if (!lien.trim()) maj({}, ["lien"]); }} />
        </label>
        {!lienOk && <p className="t2" role="alert">Seuls les liens « https:// » sont gardés.</p>}
        <div className="actions-fiche">
          <button className="btn discret" onClick={brouillon}>{p.noteId ? "Ouvrir le brouillon" : "Écrire le brouillon"}</button>
          {confirmer
            ? <button className="btn discret" onClick={() => { envoyer({ type: "publication_supprimer", id: p.id }); fermer(); }}>Confirmer la suppression</button>
            : <button className="btn discret" onClick={() => setConfirmer(true)}>Supprimer</button>}
          <span className="droite"><button className="btn" onClick={fermer}>Fermer</button></span>
        </div>
      </div>
    </div>
  );
}

/** Repères du jour dans le Planning : pas des créneaux, ils ne prennent pas de temps. */
export function ReperesDuJour({ jour, espacesVisibles, aller }: { jour: string; espacesVisibles: (id: string) => boolean; aller: Aller }) {
  const { etat } = useEtat();
  const suivis = new Map(etat.espaces.filter((e) => e.publications && !e.archive).map((e) => [e.id, e]));
  const liste = (etat.publications ?? []).filter((p) => suivis.has(p.espaceId) && espacesVisibles(p.espaceId) && jourDuRepere(p, dateLocaleDe) === jour);
  if (!liste.length) return null;
  return (
    <span className="reperes-publication">
      {liste.slice(0, 3).map((p) => {
        const e = suivis.get(p.espaceId)!;
        return (
          <button key={p.id} className={`repere-publication${p.etape === "publiee" ? " publiee" : ""}`} style={varCouleur(e.couleur)}
            onClick={() => aller({ nom: "espace", id: e.id })} title={`${e.nom} · ${NOM_ETAPE[p.etape]}${p.compte ? ` · ${p.compte}` : ""}`}
            aria-label={`Publication ${p.titre}, ${NOM_ETAPE[p.etape]}, ${e.nom}`}>
            {p.titre}
          </button>
        );
      })}
      {liste.length > 3 && <span className="t3">+{liste.length - 3}</span>}
    </span>
  );
}
