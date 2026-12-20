/**
 * Bouton micro (J45, ADR 0042) : dicter dans un champ. Le texte arrive comme un brouillon à relire,
 * jamais enregistré tout seul. L'écoute se voit (anneau, « J'écoute… », moteur affiché), s'entend
 * (bip de début et de fin), et s'arrête seule après 8 s de silence.
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { Mic, Square } from "lucide-react";
import { aideClavier, debutDePhrase, insererDictee, nettoyerDictee, type MoteurVoix } from "@grio/core";
import { accordEnLigne, bip, dicteeSystemePossible, ecouter, enLigneDisponible, moteurActuel, ouvrirDicteeSysteme, plateforme, reglerAccordEnLigne, type Ecoute } from "./moteurs";

export interface PropsMicro {
  /** Reçoit le texte nettoyé, à insérer au curseur. */
  inserer: (texte: string) => void;
  /** Texte avant le curseur, pour savoir s'il faut une majuscule. */
  avant?: () => string;
  /** Champ à focaliser quand on passe par la dictée du clavier. */
  champ?: () => HTMLElement | null;
  multiligne?: boolean;
  /** Ancrage du panneau d'explication. */
  ancre?: "haut" | "bas";
  className?: string;
  /** Texte visible à côté de l'icône (barre d'outils de la note). */
  libelle?: string;
}

const NOM_MOTEUR: Record<MoteurVoix, string> = { appareil: "sur l'appareil", "en-ligne": "en ligne", clavier: "clavier" };

export function BoutonMicro({ inserer, avant, champ, multiligne = false, ancre = "bas", className = "", libelle }: PropsMicro) {
  const [etat, setEtat] = useState<"repos" | "ecoute" | "aide" | "systeme">("repos");
  const [moteur, setMoteur] = useState<MoteurVoix>("clavier");
  const [partiel, setPartiel] = useState("");
  const [message, setMessage] = useState("");
  const [consentir, setConsentir] = useState(false);
  const ecoute = useRef<Ecoute | null>(null);
  const racine = useRef<HTMLSpanElement>(null);
  const aide = aideClavier(plateforme);
  // La bulle est placée en position fixe sous (ou sur) le bouton : jamais coupée par une barre qui défile.
  const [place, setPlace] = useState<CSSProperties>({});
  useLayoutEffect(() => {
    if (etat === "repos") return;
    const b = racine.current?.getBoundingClientRect();
    if (!b) return;
    const largeur = Math.min(340, window.innerWidth - 16);
    const left = Math.max(8, Math.min(window.innerWidth - largeur - 8, b.right - largeur));
    setPlace(ancre === "haut" ? { position: "fixed", left, bottom: window.innerHeight - b.top + 8, maxWidth: largeur } : { position: "fixed", left, top: b.bottom + 8, maxWidth: largeur });
  }, [etat, ancre]);

  useEffect(() => () => ecoute.current?.arreter(), []);
  useEffect(() => {
    if (etat !== "aide" && etat !== "systeme") return;
    const dehors = (e: PointerEvent) => { if (!racine.current?.contains(e.target as Node)) { setEtat("repos"); setConsentir(false); } };
    const touche = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); setEtat("repos"); setConsentir(false); champ?.()?.focus(); } };
    document.addEventListener("pointerdown", dehors, true);
    window.addEventListener("keydown", touche, true);
    return () => { document.removeEventListener("pointerdown", dehors, true); window.removeEventListener("keydown", touche, true); };
  }, [etat, champ]);

  const demarrer = async () => {
    setMessage("");
    const m = await moteurActuel();
    setMoteur(m);
    if (m === "clavier") {
      champ?.()?.focus();
      // Windows : on ouvre directement la dictée du système dans le champ (rien ne passe par Grio).
      if (dicteeSystemePossible()) {
        try {
          await new Promise((r) => setTimeout(r, 60)); // le champ reprend le focus avant le raccourci
          await ouvrirDicteeSysteme();
          setEtat("systeme");
          window.setTimeout(() => setEtat((e) => (e === "systeme" ? "repos" : e)), 4000);
          return;
        } catch (e) { setMessage(typeof e === "string" ? e : ""); }
      }
      setEtat("aide");
      return;
    }
    setEtat("ecoute");
    bip(true);
    ecoute.current = ecouter(m, {
      partiel: setPartiel,
      fini: (t) => {
        const propre = nettoyerDictee(t, { multiligne, debutPhrase: debutDePhrase(avant?.() ?? "") });
        if (propre) inserer(propre);
      },
      fin: (erreur) => {
        ecoute.current = null;
        bip(false);
        setPartiel("");
        if (erreur) { setMessage(erreur); setEtat("aide"); } else setEtat("repos");
      },
    });
  };

  const basculer = () => {
    if (etat === "ecoute") { ecoute.current?.arreter(); return; }
    if (etat === "aide" || etat === "systeme") { setEtat("repos"); setConsentir(false); return; }
    void demarrer();
  };

  const proposerEnLigne = enLigneDisponible() && !accordEnLigne();

  return (
    <span className={`micro ${className}`} ref={racine}>
      <button type="button" className={`btn ${libelle ? "" : "icone "}discret bouton-micro${libelle ? " avec-libelle" : ""}${etat === "ecoute" ? " ecoute" : ""}`} onMouseDown={(e) => e.preventDefault()} onClick={basculer}
        aria-pressed={etat === "ecoute"} aria-label={etat === "ecoute" ? "Arrêter la dictée" : "Dicter"} title={etat === "ecoute" ? "Arrêter la dictée" : "Dicter (voix)"}>
        {etat === "ecoute" ? <Square className="ico" /> : <Mic className="ico" />}{libelle && (etat === "ecoute" ? "Arrêter" : libelle)}
      </button>
      <span className="visuellement-cache" role="status" aria-atomic="true">
        {etat === "ecoute" ? `J'écoute, ${NOM_MOTEUR[moteur]}. Parle, puis relis.` : ""}
      </span>
      {etat === "ecoute" && (
        <span className={`bulle-micro ${ancre}`} style={place} aria-hidden="true">
          <span className="onde" /><b>J'écoute</b><span className="t3">· {NOM_MOTEUR[moteur]}</span>
          {partiel && <span className="partiel">{partiel}</span>}
        </span>
      )}
      {etat === "systeme" && (
        <span className={`bulle-micro ${ancre}`} style={place} role="status">
          <span className="onde" /><b>Dictée de Windows</b><span className="t3">· parle, elle écrit ici. Windows + H pour l'arrêter.</span>
        </span>
      )}
      {etat === "aide" && (
        <span className={`bulle-micro aide-micro ${ancre}`} style={place} role="dialog" aria-label="Dicter">
          {message && <span className="message-micro">{message}</span>}
          {!consentir ? (
            <>
              <span>{aide.touches && <kbd className="kbd">{aide.touches}</kbd>} {aide.texte}</span>
              <span className="t3">Grio n'envoie aucun son : c'est ton système qui écrit.</span>
              {proposerEnLigne && <button type="button" className="lien-micro" onClick={() => setConsentir(true)}>Ou faire transcrire par le service en ligne…</button>}
            </>
          ) : (
            <>
              <b>Service en ligne</b>
              <span>Ta voix serait envoyée au service de reconnaissance de {plateforme === "windows" ? "Microsoft" : "ton navigateur"} pour être écrite. Grio ne garde aucun son. Tu pourras retirer cet accord dans Réglages › Voix et compagnon.</span>
              <span className="ligne-boutons">
                <button type="button" className="btn" onClick={() => { setConsentir(false); setEtat("repos"); }}>Non merci</button>
                <button type="button" className="btn principal" onClick={() => { reglerAccordEnLigne(true); setConsentir(false); void demarrer(); }}>Autoriser et dicter</button>
              </span>
            </>
          )}
        </span>
      )}
    </span>
  );
}

/** Aide pour un champ texte simple : insère au curseur et garde le curseur après le texte dicté. */
export function insererDansChamp(champ: HTMLInputElement | HTMLTextAreaElement | null, valeur: string, ajout: string, poser: (v: string) => void, max?: number) {
  const c = champ?.selectionStart ?? valeur.length;
  const r = insererDictee(valeur, c, ajout, max);
  poser(r.texte);
  requestAnimationFrame(() => { champ?.focus(); champ?.setSelectionRange(r.curseur, r.curseur); });
}
