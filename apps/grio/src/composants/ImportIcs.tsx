/**
 * Importer un emploi du temps (.ics). Grio montre ce qu'il a lu et range chaque
 * intitulé dans un espace (deviné, modifiable) ; rien n'est ajouté avant « Importer ».
 * Réimporter le même calendrier remplace l'import précédent : pas de doublons.
 */
import { useMemo, useRef, useState } from "react";
import { creneauxDepuis, devinerEspace, lireIcs, normaliserLien, type CalendrierIcs, type Espace, type Id } from "@grio/core";
import { ErreurAbonnement, marquerReussi, recupererCalendrier, typePour } from "../etat/abonnements";
import { nouvelId, useEtat } from "../etat/magasin";
import { couleurLibre } from "../etat/types";
import { dateLocaleDe, decalageLocal, jourCourt } from "../donnees/temps";
import { Pastille } from "./communs";
import { annoncer } from "./Annonce";

const TAILLE_MAX = 5 * 1024 * 1024;
const NOUVEAU = "__nouveau";

/** Identifiant de source stable à partir du nom du calendrier ou du fichier. */
const sourcePour = (nom: string) =>
  "ics:" + nom.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\.ics$/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

interface Lu { cal: CalendrierIcs; nom: string; sourceId: Id; lien?: string }

export function BoutonImport({ importe }: { importe: (premiereDate: string) => void }) {
  const entree = useRef<HTMLInputElement>(null);
  const [choix, setChoix] = useState(false);
  const [lu, setLu] = useState<Lu | null>(null);
  const [erreur, setErreur] = useState("");

  const ouvrir = async (f: File | undefined) => {
    setErreur("");
    if (!f) return;
    if (f.size > TAILLE_MAX) { setErreur("Fichier trop volumineux (5 Mo maximum)."); return; }
    const cal = lireIcs(await f.text(), { decalage: decalageLocal });
    if (!cal.evenements.length) { setErreur("Aucun cours trouvé dans ce fichier. Vérifie qu'il s'agit bien d'un export .ics."); return; }
    setChoix(false);
    setLu({ cal, nom: cal.nom ?? f.name, sourceId: sourcePour(cal.nom ?? f.name) });
  };

  return (
    <>
      <button className="btn" onClick={() => setChoix(true)}>Importer</button>
      <input ref={entree} type="file" accept=".ics,text/calendar" hidden aria-hidden="true"
        onChange={(e) => { void ouvrir(e.target.files?.[0]); e.target.value = ""; }} />
      {choix && <DialogueSource fermer={() => setChoix(false)} fichier={() => entree.current?.click()} lu={(l) => { setChoix(false); setLu(l); }} />}
      {erreur && <DialogueMessage texte={erreur} fermer={() => setErreur("")} />}
      {lu && <DialogueImport {...lu} fermer={() => setLu(null)} importe={(d) => { setLu(null); importe(d); }} />}
    </>
  );
}

const AIDES: Array<[string, string]> = [
  ["Pronote", "Emploi du temps › icône calendrier « Exporter » › copier le lien iCal."],
  ["ADE / Hyperplanning (université)", "Bouton « Export agenda » ou « Synchroniser » › générer l'URL › copier."],
  ["Google Agenda", "Paramètres de l'agenda › « Adresse secrète au format iCal »."],
  ["Outlook", "Paramètres › Calendrier › Calendriers partagés › Publier › lien ICS."],
];

/** Choisir la source : lien d'abonnement (se met à jour tout seul) ou fichier .ics. */
function DialogueSource({ fermer, fichier, lu }: { fermer: () => void; fichier: () => void; lu: (l: Lu) => void }) {
  const [lien, setLien] = useState("");
  const [erreur, setErreur] = useState("");
  const [occupe, setOccupe] = useState(false);
  const continuer = async () => {
    const n = normaliserLien(lien);
    if (!n.ok) { setErreur(n.raison); return; }
    setErreur(""); setOccupe(true);
    try {
      const cal = await recupererCalendrier(n.url);
      if (!cal.evenements.length) { setErreur("Ce calendrier ne contient aucun cours pour l'instant."); return; }
      lu({ cal, nom: cal.nom ?? new URL(n.url).hostname, sourceId: `abo-${nouvelId()}`, lien: n.url });
    } catch (e) {
      setErreur(e instanceof ErreurAbonnement ? e.message : "Connexion impossible.");
    } finally { setOccupe(false); }
  };
  return (
    <div className="voile" onClick={(e) => { if (e.target === e.currentTarget) fermer(); }}>
      <form className="dialogue import-source" role="dialog" aria-label="Importer un emploi du temps" onSubmit={(e) => { e.preventDefault(); void continuer(); }}>
        <h2>Importer un emploi du temps</h2>
        <label className="champ-lien">
          <span className="etiquette">Lien d'abonnement (recommandé)</span>
          <input type="url" inputMode="url" autoComplete="off" spellCheck={false} autoFocus placeholder="https://… ou webcal://…" value={lien} onChange={(e) => setLien(e.target.value)} />
          <span className="t3">Grio le relit tout seul : un cours déplacé par l'école apparaît sans rien refaire. Le lien reste sur tes appareils.</span>
        </label>
        {erreur && <p className="message-calme" role="status">{erreur}</p>}
        <details className="aide-lien">
          <summary>Où trouver ce lien ?</summary>
          <dl>{AIDES.map(([q, r]) => <div key={q}><dt>{q}</dt><dd>{r}</dd></div>)}</dl>
          <p className="t3">Les menus changent selon les établissements : cherche « iCal », « ICS », « exporter » ou « synchroniser ».</p>
        </details>
        <div className="actions" style={{ marginTop: 0, justifyContent: "space-between" }}>
          <button type="button" className="btn discret" onClick={fichier}>J'ai un fichier .ics</button>
          <span style={{ display: "flex", gap: 8 }}>
            <button type="button" className="btn discret" onClick={fermer}>Annuler</button>
            <button type="submit" className="btn principal" disabled={occupe || !lien.trim()}>{occupe ? "Lecture…" : "Continuer"}</button>
          </span>
        </div>
      </form>
    </div>
  );
}

function DialogueMessage({ texte, fermer }: { texte: string; fermer: () => void }) {
  return (
    <div className="voile" onClick={(e) => { if (e.target === e.currentTarget) fermer(); }}>
      <div className="dialogue" role="alertdialog" aria-label="Import impossible">
        <h2>Import impossible</h2>
        <p className="t2">{texte}</p>
        <div className="actions" style={{ marginTop: 0, justifyContent: "flex-end" }}><button className="btn principal" autoFocus onClick={fermer}>Compris</button></div>
      </div>
    </div>
  );
}

function DialogueImport({ cal, nom, sourceId, lien, fermer, importe }: Lu & { fermer: () => void; importe: (premiereDate: string) => void }) {
  const { etat, envoyer } = useEtat();
  const actifs = etat.espaces.filter((e) => !e.archive);
  const dejaImportes = etat.creneaux.filter((c) => c.sourceId === sourceId).length;

  // Intitulés distincts, du plus fréquent au plus rare.
  const intitules = useMemo(() => {
    const n = new Map<string, number>();
    for (const e of cal.evenements) n.set(e.titre, (n.get(e.titre) ?? 0) + 1);
    return [...n.entries()].sort((a, b) => b[1] - a[1]);
  }, [cal]);
  const [choix, setChoix] = useState<Record<string, string>>(() =>
    Object.fromEntries(intitules.map(([t]) => [t, devinerEspace(t, etat.espaces) ?? ""])),
  );

  const premiere = cal.evenements[0];
  const derniere = cal.evenements[cal.evenements.length - 1];

  const importer = () => {
    // « Nouvel espace » : une matière par intitulé.
    const nouveaux: Espace[] = [];
    const espacePour = new Map<string, string>();
    for (const [t] of intitules) {
      const c = choix[t] ?? "";
      if (c === NOUVEAU) {
        // La couleur la moins utilisée, pour distinguer le nouvel espace d'un coup d'œil.
        const couleur = couleurLibre([...actifs, ...nouveaux], false);
        const e: Espace = { id: nouvelId(), nom: t, type: "matiere", couleur };
        nouveaux.push(e);
        espacePour.set(t, e.id);
      } else if (c) espacePour.set(t, c);
    }
    const correspondances: Record<string, Id> = Object.fromEntries(intitules.map(([t]) => [t, espacePour.get(t) ?? ""]));
    // Identifiants stables par occurrence : réimporter ne casse pas les liens des notes (ADR 0013).
    const creneaux = creneauxDepuis(cal, sourceId, correspondances, typePour({ ...etat, espaces: [...etat.espaces, ...nouveaux] }));
    if (lien) {
      marquerReussi(sourceId);
      envoyer({ type: "abonner", abonnement: { id: sourceId, nom, url: lien, correspondances, ajouteLe: new Date().toISOString() }, creneaux, espaces: nouveaux });
      annoncer(`${creneaux.length} créneaux importés. Grio relira ce calendrier tout seul.`);
    } else {
      envoyer({ type: "importer_creneaux", sourceId, creneaux, espaces: nouveaux });
      annoncer(`${creneaux.length} créneaux importés${dejaImportes ? " (import précédent remplacé)" : ""}.`);
    }
    const aVenir = cal.evenements.find((e) => e.debut >= new Date().toISOString()) ?? premiere;
    importe(aVenir ? dateLocaleDe(aVenir.debut) : "");
  };

  return (
    <div className="voile" onClick={(e) => { if (e.target === e.currentTarget) fermer(); }}>
      <form className="dialogue import" role="dialog" aria-label="Importer un emploi du temps" onSubmit={(e) => { e.preventDefault(); importer(); }}>
        <div>
          <h2>{nom}</h2>
          <p className="t2" style={{ fontSize: "var(--fs-13)", marginTop: 4 }}>
            {cal.evenements.length} créneaux
            {premiere && derniere ? `, du ${jourCourt(dateLocaleDe(premiere.debut))} au ${jourCourt(dateLocaleDe(derniere.debut))}` : ""}
            {cal.ignores ? ` · ${cal.ignores} ignoré${cal.ignores > 1 ? "s" : ""} (journée entière ou annulé)` : ""}
          </p>
        </div>
        <span className="etiquette">Range chaque cours dans un espace</span>
        <div className="intitules">
          {intitules.map(([t, n]) => {
            const v = choix[t] ?? "";
            return (
              <label key={t} className="intitule">
                <span className="nom">{t}<small>{n} fois</small></span>
                <span className="puce-champ">
                  {v && v !== NOUVEAU ? <Pastille espace={etat.espaces.find((e) => e.id === v)} /> : null}
                  <select value={v} onChange={(e) => setChoix({ ...choix, [t]: e.target.value })} aria-label={`Espace pour ${t}`}>
                    <option value="">Sans espace</option>
                    {actifs.map((e) => <option key={e.id} value={e.id}>{e.nom}</option>)}
                    <option value={NOUVEAU}>Nouvel espace « {t.length > 28 ? `${t.slice(0, 28)}…` : t} »</option>
                  </select>
                </span>
              </label>
            );
          })}
        </div>
        {dejaImportes > 0 && <p className="t3" style={{ fontSize: "var(--fs-13)" }}>Ce calendrier a déjà été importé : ses {dejaImportes} créneaux seront remplacés. Tes créneaux à toi ne bougent pas.</p>}
        <div className="actions" style={{ marginTop: 0, justifyContent: "flex-end" }}>
          <button type="button" className="btn discret" onClick={fermer}>Annuler</button>
          <button type="submit" className="btn principal">{lien ? "S'abonner" : "Importer"} · {cal.evenements.length} créneaux</button>
        </div>
      </form>
    </div>
  );
}
