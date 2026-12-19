/**
 * Importer un emploi du temps (.ics). Grio montre ce qu'il a lu et range chaque
 * intitulé dans un espace (deviné, modifiable) ; rien n'est ajouté avant « Importer ».
 * Réimporter le même calendrier remplace l'import précédent : pas de doublons.
 */
import { useMemo, useRef, useState } from "react";
import { devinerEspace, lireIcs, type CalendrierIcs, type Espace } from "@grio/core";
import { nouvelId, useEtat } from "../etat/magasin";
import { COULEURS, estActivite } from "../etat/types";
import { dateLocaleDe, decalageLocal, jourCourt } from "../donnees/temps";
import { Pastille } from "./communs";
import { annoncer } from "./Annonce";

const TAILLE_MAX = 5 * 1024 * 1024;
const NOUVEAU = "__nouveau";

/** Identifiant de source stable à partir du nom du calendrier ou du fichier. */
const sourcePour = (nom: string) =>
  "ics:" + nom.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\.ics$/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function BoutonImport({ importe }: { importe: (premiereDate: string) => void }) {
  const entree = useRef<HTMLInputElement>(null);
  const [lu, setLu] = useState<{ cal: CalendrierIcs; fichier: string } | null>(null);
  const [erreur, setErreur] = useState("");

  const ouvrir = async (f: File | undefined) => {
    setErreur("");
    if (!f) return;
    if (f.size > TAILLE_MAX) { setErreur("Fichier trop volumineux (5 Mo maximum)."); return; }
    const cal = lireIcs(await f.text(), { decalage: decalageLocal });
    if (!cal.evenements.length) { setErreur("Aucun cours trouvé dans ce fichier. Vérifie qu'il s'agit bien d'un export .ics."); return; }
    setLu({ cal, fichier: f.name });
  };

  return (
    <>
      <button className="btn" onClick={() => entree.current?.click()}>Importer</button>
      <input ref={entree} type="file" accept=".ics,text/calendar" hidden aria-hidden="true"
        onChange={(e) => { void ouvrir(e.target.files?.[0]); e.target.value = ""; }} />
      {erreur && <DialogueMessage texte={erreur} fermer={() => setErreur("")} />}
      {lu && <DialogueImport cal={lu.cal} fichier={lu.fichier} fermer={() => setLu(null)} importe={(d) => { setLu(null); importe(d); }} />}
    </>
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

function DialogueImport({ cal, fichier, fermer, importe }: { cal: CalendrierIcs; fichier: string; fermer: () => void; importe: (premiereDate: string) => void }) {
  const { etat, envoyer } = useEtat();
  const actifs = etat.espaces.filter((e) => !e.archive);
  const sourceId = sourcePour(cal.nom ?? fichier);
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
        // D'abord parmi les matières (pastille pleine), puis tous espaces confondus.
        const tous = [...actifs, ...nouveaux];
        const usage = (c: string, matieresSeules: boolean) => tous.filter((x) => x.couleur === c && (!matieresSeules || !estActivite(x))).length;
        const couleur = [...COULEURS].sort((x, y) => usage(x, true) - usage(y, true) || usage(x, false) - usage(y, false))[0] ?? "blue";
        const e: Espace = { id: nouvelId(), nom: t, type: "matiere", couleur };
        nouveaux.push(e);
        espacePour.set(t, e.id);
      } else if (c) espacePour.set(t, c);
    }
    const tous = [...etat.espaces, ...nouveaux];
    const creneaux = cal.evenements.map((ev) => {
      const espaceId = espacePour.get(ev.titre);
      const espace = tous.find((e) => e.id === espaceId);
      return {
        id: nouvelId(), titre: ev.titre, debut: ev.debut, fin: ev.fin, sourceId,
        type: espace && estActivite(espace) ? ("activite" as const) : ("cours" as const),
        ...(espaceId ? { espaceId } : {}),
      };
    });
    envoyer({ type: "importer_creneaux", sourceId, creneaux, espaces: nouveaux });
    annoncer(`${creneaux.length} créneaux importés${dejaImportes ? " (import précédent remplacé)" : ""}.`);
    const aVenir = cal.evenements.find((e) => e.debut >= new Date().toISOString()) ?? premiere;
    importe(aVenir ? dateLocaleDe(aVenir.debut) : "");
  };

  return (
    <div className="voile" onClick={(e) => { if (e.target === e.currentTarget) fermer(); }}>
      <form className="dialogue import" role="dialog" aria-label="Importer un emploi du temps" onSubmit={(e) => { e.preventDefault(); importer(); }}>
        <div>
          <h2>{cal.nom ?? fichier}</h2>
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
          <button type="submit" className="btn principal">Importer {cal.evenements.length} créneaux</button>
        </div>
      </form>
    </div>
  );
}
