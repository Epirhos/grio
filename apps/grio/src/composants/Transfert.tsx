/**
 * Transférer entre appareils (J11, ADR 0009) : une archive .grio, chiffrée par défaut,
 * importée et FUSIONNÉE sans rien écraser. Sauvegarde automatique avant, « Annuler » après.
 */
import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { deballer, emballer, ErreurTransfert, fusionner, horlogeNeuve, infosArchive, type Replique, type Resume } from "@grio/core";
import { useEtat } from "../etat/magasin";
import { dansApp } from "../etat/stockage";
import { enregistrerFichier, ouvrirFichier } from "../etat/fichiers";
import type { Etat } from "../etat/types";
import { annoncer } from "./Annonce";

/** `avecLiens` : les liens d'emploi du temps (secrets) ne partent que dans une archive chiffrée (ADR 0013). */
const replique = (e: Etat, avecLiens = true): Replique => ({
  espaces: e.espaces, taches: e.taches, creneaux: e.creneaux, notes: e.notes, vues: e.vues,
  journal: e.journal ?? [], alias: e.alias ?? {}, tombes: e.tombes ?? [],
  ...(e.identite ? { identite: e.identite } : {}),
  ...(e.modeles?.length ? { modeles: e.modeles } : {}),
  ...(e.sites?.length ? { sites: e.sites } : {}),
  ...(e.agendas?.length ? { agendas: e.agendas } : {}),
  ...(e.ecritures?.length ? { ecritures: e.ecritures } : {}),
  ...(e.publications?.length ? { publications: e.publications } : {}),
  ...(e.planches?.length ? { planches: e.planches } : {}),
  ...(avecLiens && e.abonnements?.length ? { abonnements: e.abonnements } : {}),
} as unknown as Replique);

const date = () => { const d = new Date(); const p = (n: number) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`; };

export function Transfert() {
  const { etat, envoyer } = useEtat();
  const [mode, setMode] = useState<null | "exporter" | "importer">(null);
  const [mdp, setMdp] = useState("");
  const [sansMdp, setSansMdp] = useState(false);
  const [avecLiens, setAvecLiens] = useState(true);
  const nbLiens = etat.abonnements?.length ?? 0;
  const [archive, setArchive] = useState<string | null>(null);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState("");
  const [bilan, setBilan] = useState<{ resume: Resume; avant: Etat } | null>(null);
  const appareil = etat.appareil?.id ?? "inconnu";

  const fermer = () => { setMode(null); setMdp(""); setSansMdp(false); setArchive(null); setErreur(""); };

  const exporter = async () => {
    if (!sansMdp && mdp.length < 8) { setErreur("8 caractères au moins."); return; }
    setOccupe(true); setErreur("");
    try {
      const texte = await emballer(replique(etat, !sansMdp && avecLiens), appareil, sansMdp ? undefined : mdp);
      if (await enregistrerFichier(`grio-${date()}.grio`, texte)) { annoncer("Archive créée. Importe-la sur ton autre appareil."); fermer(); }
    } catch { setErreur("L'archive n'a pas pu être écrite."); }
    setOccupe(false);
  };

  const choisir = async () => {
    setErreur("");
    const t = await ouvrirFichier().catch(() => null);
    if (!t) return;
    try { const i = infosArchive(t); setArchive(t); if (!i.chiffree) await importer(t); }
    catch (e) { setErreur(e instanceof ErreurTransfert ? e.message : "Fichier illisible."); }
  };

  const importer = async (texte = archive) => {
    if (!texte) return;
    setOccupe(true); setErreur("");
    try {
      const { replique: distante, appareil: source } = await deballer(texte, mdp || undefined);
      if (source === appareil) { setErreur("Cette archive vient de cet appareil : rien à fusionner."); setOccupe(false); return; }
      // Sauvegarde du coffre avant de toucher à quoi que ce soit.
      if (dansApp()) await invoke("sauvegarder_coffre");
      const avant = etat;
      const h = etat.appareil?.horloge ?? horlogeNeuve(appareil);
      const r = fusionner(replique(etat), distante, h, Date.now());
      const apres = { ...etat, ...(r.replique as unknown as Partial<Etat>), ...(etat.appareil ? { appareil: { ...etat.appareil, horloge: r.horloge } } : {}) } as Etat;
      envoyer({ type: "remplacer_etat", etat: apres });
      setBilan({ resume: r.resume, avant });
      fermer();
    } catch (e) { setErreur(e instanceof ErreurTransfert ? e.message : "L'import a échoué : rien n'a été modifié."); }
    setOccupe(false);
  };

  if (bilan) {
    const r = bilan.resume;
    const rien = !r.ajoutes && !r.modifies && !r.supprimes && !r.conflits.length && !r.revisions;
    return (
      <div className="transfert bilan-import">
        <p><b>{rien ? "Déjà à jour : rien de nouveau." : "Import terminé."}</b></p>
        {!rien && <ul className="t2">
          {r.ajoutes > 0 && <li>{r.ajoutes} élément{r.ajoutes > 1 ? "s" : ""} ajouté{r.ajoutes > 1 ? "s" : ""}</li>}
          {r.modifies > 0 && <li>{r.modifies} mis à jour</li>}
          {r.supprimes > 0 && <li>{r.supprimes} supprimé{r.supprimes > 1 ? "s" : ""} sur l'autre appareil</li>}
          {r.revisions > 0 && <li>{r.revisions} révision{r.revisions > 1 ? "s" : ""} ajoutée{r.revisions > 1 ? "s" : ""}</li>}
          {r.conflits.map((c) => <li key={c.collection + c.id}>« {c.titre} » modifié sur les deux appareils : les deux versions sont gardées (« … (autre version) »).</li>)}
        </ul>}
        <div className="rangee-boutons">
          <button className="btn principal" onClick={() => setBilan(null)}>OK</button>
          {!rien && <button className="btn discret" onClick={() => { envoyer({ type: "remplacer_etat", etat: bilan.avant }); setBilan(null); annoncer("Import annulé : tout est revenu comme avant."); }}>Annuler l'import</button>}
        </div>
      </div>
    );
  }

  return (
    <div className="transfert">
      <p className="t2 aide">Pas encore de synchronisation automatique. Crée une archive sur un appareil, importe-la sur l'autre : Grio fusionne sans rien écraser, et garde une sauvegarde avant.</p>
      {mode === null && (
        <div className="rangee-boutons">
          <button className="btn" onClick={() => setMode("exporter")}>Créer une archive…</button>
          <button className="btn" onClick={() => { setMode("importer"); void choisir(); }}>Importer une archive…</button>
        </div>
      )}
      {mode === "exporter" && (
        <div className="champ-transfert">
          {!sansMdp ? <>
            <label className="t2">Mot de passe de l'archive
              <input type="password" value={mdp} autoComplete="new-password" onChange={(e) => setMdp(e.target.value)} placeholder="8 caractères au moins" />
            </label>
            <p className="t3">Il sera demandé à l'import. Grio ne peut pas le retrouver.</p>
          </> : <p className="avertissement-neutre">Sans mot de passe, quiconque obtient le fichier (cloud, messagerie, clé USB perdue) peut lire toutes tes notes.</p>}
          <label className="interrupteur large"><input type="checkbox" checked={sansMdp} onChange={(e) => setSansMdp(e.target.checked)} />Sans mot de passe</label>
          {nbLiens > 0 && (sansMdp
            ? <p className="t3">Sans mot de passe, ton lien d'emploi du temps n'est pas inclus.</p>
            : <label className="interrupteur large"><input type="checkbox" checked={avecLiens} onChange={(e) => setAvecLiens(e.target.checked)} />Inclure ton lien d'emploi du temps (il se mettra à jour sur l'autre appareil)</label>)}
          <div className="rangee-boutons">
            <button className="btn principal" disabled={occupe} onClick={() => void exporter()}>{occupe ? "Chiffrement…" : "Créer l'archive"}</button>
            <button className="btn discret" onClick={fermer}>Annuler</button>
          </div>
        </div>
      )}
      {mode === "importer" && archive && (
        <div className="champ-transfert">
          <label className="t2">Mot de passe de l'archive
            <input type="password" value={mdp} autoComplete="off" onChange={(e) => setMdp(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void importer(); }} />
          </label>
          <div className="rangee-boutons">
            <button className="btn principal" disabled={occupe || !mdp} onClick={() => void importer()}>{occupe ? "Déchiffrement…" : "Importer et fusionner"}</button>
            <button className="btn discret" onClick={fermer}>Annuler</button>
          </div>
        </div>
      )}
      {mode === "importer" && !archive && !erreur && <button className="btn discret" onClick={fermer}>Annuler</button>}
      {erreur && <p className="avertissement-neutre" role="alert">{erreur} {mode && <button className="btn discret" onClick={fermer}>Fermer</button>}</p>}
    </div>
  );
}
