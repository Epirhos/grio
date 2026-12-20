/**
 * Emplois du temps suivis par lien (J15) : une ligne discrète par abonnement, sous l'en-tête du Planning.
 * Jamais d'alerte rouge : l'ancienne version reste affichée tant que la nouvelle n'est pas sûre.
 */
import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { etatLisible, lienMasque } from "@grio/core";
import { useEtat } from "../etat/magasin";
import { oublierEtat, useActualisation, useAttente, useEtatsAbonnements } from "../etat/abonnements";
import { annoncer } from "./Annonce";

export function SuiviAbonnements() {
  const { etat, envoyer } = useEtat();
  const etats = useEtatsAbonnements();
  const attente = useAttente();
  const { actualiser, appliquerAttente, garderAncien } = useActualisation();
  const [oubli, setOubli] = useState<string | null>(null);
  const [occupe, setOccupe] = useState<string | null>(null);
  const abonnements = etat.abonnements ?? [];
  if (!abonnements.length) return null;
  const maintenant = Date.now();

  return (
    <div className="suivi-abonnements">
      {abonnements.map((a) => {
        const { texte, verifier } = etatLisible(etats[a.id], maintenant);
        const att = attente[a.id];
        return (
          <div key={a.id} className="abonnement">
            <div className="ligne">
              <RefreshCw className={`ico${occupe === a.id ? " tourne" : ""}`} aria-hidden="true" />
              <span className="nom">{a.nom}</span>
              <span className="t3 lien" title="Le lien complet reste caché : il donne accès à ton emploi du temps.">{lienMasque(a.url)}</span>
              <span className={`t3 statut${verifier ? " a-verifier" : ""}`} role="status">{occupe === a.id ? "Actualisation…" : texte}</span>
              <span className="droite">
                <button className="btn discret petit" disabled={occupe === a.id} onClick={async () => { setOccupe(a.id); await actualiser(a.id, true); setOccupe(null); }}>Actualiser</button>
                <button className="btn discret petit" onClick={() => setOubli(a.id)}>Oublier ce lien</button>
              </span>
            </div>
            {att && (
              <div className="attente" role="alert">
                <span>La nouvelle version retire {att.retires} cours sur {att.total}. Changement de semestre, ou erreur côté école ?</span>
                <span className="droite">
                  <button className="btn discret petit" onClick={() => garderAncien(a.id)}>Garder l'ancien</button>
                  <button className="btn principal petit" onClick={() => appliquerAttente(a.id)}>Mettre à jour</button>
                </span>
              </div>
            )}
          </div>
        );
      })}
      {oubli && (
        <div className="voile" onClick={(e) => { if (e.target === e.currentTarget) setOubli(null); }}>
          <div className="dialogue" role="alertdialog" aria-label="Oublier ce lien">
            <h2>Oublier ce lien ?</h2>
            <p className="t2">Grio efface le lien de cet appareil et ne relira plus ce calendrier. Les cours déjà importés restent dans ton Planning ; tes notes aussi.</p>
            <p className="t3">Sur tes autres appareils, le lien disparaîtra au prochain transfert. Pour le rendre inutilisable partout, régénère-le aussi depuis ton ENT.</p>
            <div className="actions" style={{ marginTop: 0, justifyContent: "flex-end" }}>
              <button className="btn discret" autoFocus onClick={() => setOubli(null)}>Annuler</button>
              <button className="btn principal" onClick={() => { envoyer({ type: "oublier_abonnement", id: oubli }); oublierEtat(oubli); setOubli(null); annoncer("Lien oublié."); }}>Oublier</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
