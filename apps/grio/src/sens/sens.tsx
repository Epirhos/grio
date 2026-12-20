/**
 * Recherche par le sens (J40, ADR 0037). Le modèle (Model2Vec, 128 Mo) se télécharge à la demande ; les vecteurs
 * des notes sont calculés sur l'appareil et gardés en mémoire seulement. Sans modèle, la recherche par mots suffit.
 */
import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { passagesSens, plusProches, pourPassage, pourRequete, type PassageSens, type TrouveSens } from "@grio/core";
import { dansApp } from "../etat/stockage";

interface EtatSens { installe: boolean; telechargement: [number, number] | null; charge: boolean; taille_disque: number }
const CLE_INVITE = "grio.sensInvite";
const mobile = () => /android|iphone|ipad/i.test(navigator.userAgent);
const mo = (o: number) => `${Math.round(o / 1_000_000)} Mo`;

/** État du modèle, tenu à jour par les événements de téléchargement. */
export function useEtatSens() {
  const [etat, setEtat] = useState<EtatSens | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  useEffect(() => {
    if (!dansApp()) return;
    const lire = () => invoke<EtatSens>("sens_etat").then(setEtat, () => setEtat(null));
    lire();
    const p1 = listen<[number, number]>("grio://sens-progression", (e) => setEtat((s) => s && { ...s, telechargement: e.payload }));
    const p2 = listen<string | null>("grio://sens-fin", (e) => { setErreur(e.payload && e.payload !== "annulé" ? e.payload : null); lire(); window.dispatchEvent(new Event("grio:sens")); });
    const p3 = () => lire();
    window.addEventListener("grio:sens", p3);
    return () => { void p1.then((f) => f()); void p2.then((f) => f()); window.removeEventListener("grio:sens", p3); };
  }, []);
  return { etat, erreur, setErreur };
}

export function ReglagesSens() {
  const { etat, erreur, setErreur } = useEtatSens();
  const [wifi, setWifi] = useState(!mobile());
  if (!dansApp() || !etat) return <p className="t3">Disponible dans l'application installée.</p>;
  const dl = etat.telechargement;
  return (
    <div className="reglages-sens">
      <p className="t2">Trouve « mitochondrie » quand tu cherches « énergie de la cellule ». Le calcul se fait sur ton appareil : rien ne sort, même pour les notes privées.</p>
      {dl ? (
        <div className="progression-sens">
          <progress max={dl[1]} value={dl[0]} aria-label="Téléchargement du modèle" />
          <span className="t3">{mo(dl[0])} sur {mo(dl[1])}</span>
          <button className="btn discret" onClick={() => void invoke("sens_annuler")}>Annuler</button>
        </div>
      ) : etat.installe ? (
        <div className="ligne-sens">
          <span className="t2">Installée · {mo(etat.taille_disque)} sur ton appareil</span>
          <button className="btn discret" onClick={() => void invoke("sens_supprimer").then(() => window.dispatchEvent(new Event("grio:sens")))}>Supprimer</button>
        </div>
      ) : (
        <>
          {mobile() && <label className="interrupteur large"><input type="checkbox" checked={wifi} onChange={(e) => setWifi(e.target.checked)} />Je suis en Wi-Fi (le téléchargement est gros)</label>}
          <button className="btn" disabled={!wifi} onClick={() => { setErreur(null); void invoke("sens_installer").then(() => window.dispatchEvent(new Event("grio:sens"))); }}>
            Activer la recherche par le sens
          </button>
          <p className="t3">Téléchargement unique de 530 Mo, réduit à 150 Mo sur ton appareil. Vérifié avant installation.</p>
        </>
      )}
      {erreur && <p className="t2" role="alert">{erreur}</p>}
      <p className="t3">Modèle potion-multilingual-128M (Minish Lab), licence MIT, version figée.</p>
    </div>
  );
}

interface Indexee { cle: string; passages: PassageSens[]; vecteurs: number[][] }
const memoire = new Map<string, Indexee>();

async function indexer(notes: readonly { id: string; titre: string; texte: string; modifieLe: string }[]) {
  const aFaire: { cle: string; id: string; passages: PassageSens[] }[] = [];
  for (const n of notes) {
    const cle = `${n.modifieLe}:${n.texte.length}`;
    if (memoire.get(n.id)?.cle === cle) continue;
    aFaire.push({ cle, id: n.id, passages: passagesSens(n) });
  }
  // Par lots bornés (512 textes au plus par appel).
  let lot: typeof aFaire = [];
  let taille = 0;
  const vider = async () => {
    if (!lot.length) return;
    const textes = lot.flatMap((x) => x.passages.map((p) => pourPassage(p.texte)));
    const v = await invoke<number[][]>("sens_vecteurs", { textes });
    let k = 0;
    for (const x of lot) { memoire.set(x.id, { cle: x.cle, passages: x.passages, vecteurs: v.slice(k, k + x.passages.length) }); k += x.passages.length; }
    lot = []; taille = 0;
  };
  for (const x of aFaire) {
    if (taille + x.passages.length > 512) await vider();
    lot.push(x); taille += x.passages.length;
  }
  await vider();
}

/** Notes proches de la requête par le sens (vide si le modèle n'est pas installé). */
export function useRechercheSens(q: string, notes: readonly { id: string; titre: string; texte: string; modifieLe: string }[], actif: boolean): TrouveSens[] {
  const [res, setRes] = useState<TrouveSens[]>([]);
  const tour = useRef(0);
  useEffect(() => {
    const requete = q.trim();
    if (!actif || requete.length < 3) { setRes([]); return; }
    const t = ++tour.current;
    const id = window.setTimeout(() => {
      void (async () => {
        try {
          await indexer(notes);
          const [vq] = await invoke<number[][]>("sens_vecteurs", { textes: [pourRequete(requete)] });
          if (t !== tour.current || !vq) return;
          const ids = new Set(notes.map((n) => n.id));
          const index = [...memoire].filter(([nid]) => ids.has(nid)).flatMap(([, x]) => x.passages.map((p, i) => ({ passage: p, vecteur: x.vecteurs[i]! })));
          setRes(plusProches(vq, index));
        } catch { setRes([]); }
      })();
    }, 220);
    return () => window.clearTimeout(id);
  }, [q, actif, notes]);
  return res;
}

/** Ligne discrète sous une recherche pauvre en résultats : une seule fois, refusable pour de bon. */
export function InviteSens({ ouvrirReglages }: { ouvrirReglages: () => void }) {
  const [vu, setVu] = useState(() => localStorage.getItem(CLE_INVITE) === "non");
  if (vu || !dansApp()) return null;
  return (
    <p className="t3 invite-sens">
      Rien de proche ? <button className="lien" onClick={ouvrirReglages}>Essayer la recherche par le sens</button>
      {" · "}<button className="lien" onClick={() => { localStorage.setItem(CLE_INVITE, "non"); setVu(true); }}>Ne plus proposer</button>
    </p>
  );
}
