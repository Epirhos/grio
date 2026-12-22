/**
 * Réglages, volontairement courts : la journée de travail (utilisée par « Placer pour moi »)
 * le thème et l'accès d'un assistant IA (lecture seule, désactivé par défaut). Chaque jour a ses heures ; un jour peut être sans travail.
 */
import { ReglagesPauses } from "../sources/pauses";
import { ReglagesAgendas } from "./ReglagesAgendas";
import { ReglagesEcriture } from "../ecriture/ecriture";
import { ReglagesSens } from "../sens/sens";
import { ReglagesCapture } from "../capture/ReglagesCapture";
import { ReglagesSources } from "../sources/ReglagesSources";
import { ReglagesRappels } from "../rappels/Rappels";
import { ReglagesRevue } from "../revue/Revue";
import { ReglagesPhotos } from "../pieces/ReglagesPhotos";
import { ReglagesEchauffement } from "../echauffement/Echauffement";
import { ReglagesDurees } from "../durees/durees";
import { ChoixAmbiance } from "./Apparence";
import { ouvrirAtelier } from "./Couverture";
import { ouvrirGuide } from "../guide/Guide";
import { lancerDemo } from "../demo/commandes";
import { X, BookOpenCheck, Compass, Bell, CalendarClock, PenLine, Palette, Globe, Smartphone } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useEtat } from "../etat/magasin";
import { PREFERENCES_PAR_DEFAUT, type Preferences } from "../etat/types";
import { AssistantIA } from "./AssistantIA";
import { Transfert } from "./Transfert";
import { ReglagesVoix } from "../voix/ReglagesVoix";

const JOURS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];
const ordre = [1, 2, 3, 4, 5, 6, 0];
const versHeure = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
const versMin = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));

type Rubrique = "journee" | "rappels" | "ecrire" | "apparence" | "web" | "appareils";
const RUBRIQUES: { id: Rubrique; nom: string; Icone: typeof Bell }[] = [
  { id: "journee", nom: "Journée et planning", Icone: CalendarClock },
  { id: "rappels", nom: "Notifications", Icone: Bell },
  { id: "ecrire", nom: "Écrire et parler", Icone: PenLine },
  { id: "apparence", nom: "Apparence", Icone: Palette },
  { id: "web", nom: "Web et assistant", Icone: Globe },
  { id: "appareils", nom: "Appareils et aide", Icone: Smartphone },
];

export function Reglages({ fermer }: { fermer: () => void }) {
  const { etat, envoyer } = useEtat();
  const p: Preferences = etat.preferences ?? PREFERENCES_PAR_DEFAUT;
  const poser = (n: Preferences) => envoyer({ type: "preferences", preferences: n });
  const jour = (j: number, v: { debut: number; fin: number } | null) => poser({ ...p, journees: p.journees.map((x, i) => (i === j ? v : x)) });

  const [rubrique, setRubrique] = useState<Rubrique>(() => (sessionStorage.getItem("grio.reglages.rubrique") as Rubrique | null) ?? "journee");
  useEffect(() => { sessionStorage.setItem("grio.reglages.rubrique", rubrique); }, [rubrique]);
  const T = ({ children }: { children: string }) => <h3 className="titre-rubrique">{children}</h3>;
  const contenus: Record<Rubrique, ReactNode> = {
    journee: <>
        <T>Ma journée de travail</T>
        <p className="t2 aide">« Placer pour moi » ne propose des séances que dans ces heures.</p>
        <div className="journees">
          {ordre.map((j, k) => {
            const v = p.journees[j] ?? null;
            return (
              <div key={j} className={`journee${v ? "" : " off"}`}>
                <label className="interrupteur"><input type="checkbox" checked={!!v} onChange={(e) => jour(j, e.target.checked ? { debut: 8 * 60, fin: 21 * 60 } : null)} />{JOURS[k]}</label>
                {v ? <>
                  <input type="time" step={900} value={versHeure(v.debut)} aria-label={`${JOURS[k]}, début`} onChange={(e) => e.target.value && jour(j, { ...v, debut: versMin(e.target.value) })} />
                  <span>–</span>
                  <input type="time" step={900} value={versHeure(v.fin)} aria-label={`${JOURS[k]}, fin`} onChange={(e) => e.target.value && jour(j, { ...v, fin: versMin(e.target.value) })} />
                </> : <span className="t3">Sans travail</span>}
              </div>
            );
          })}
        </div>
        <div className={`journee${p.pause ? "" : " off"}`}>
          <label className="interrupteur"><input type="checkbox" checked={!!p.pause} onChange={(e) => {
            const { pause: _p, ...reste } = p;
            poser(e.target.checked ? { ...reste, pause: { debut: 12 * 60, fin: 13 * 60 + 30 } } : reste);
          }} />Pause midi</label>
          {p.pause && <>
            <input type="time" step={900} value={versHeure(p.pause.debut)} aria-label="Pause, début" onChange={(e) => e.target.value && poser({ ...p, pause: { ...p.pause!, debut: versMin(e.target.value) } })} />
            <span>–</span>
            <input type="time" step={900} value={versHeure(p.pause.fin)} aria-label="Pause, fin" onChange={(e) => e.target.value && poser({ ...p, pause: { ...p.pause!, fin: versMin(e.target.value) } })} />
          </>}
        </div>

      <T>Agendas</T>
      <ReglagesAgendas />
      <T>Mes durées</T>
      <ReglagesDurees />
    </>,
    rappels: <>
      <T>Notifications et rappels</T>
      <ReglagesRappels />
      <ReglagesRevue />
      <ReglagesEchauffement />
    </>,
    ecrire: <>
      <ReglagesEcriture />
      <T>Voix et compagnon</T>
      <ReglagesVoix />
      <T>Photos du tableau</T>
      <ReglagesPhotos />
      <T>Recherche par le sens</T>
      <ReglagesSens />
    </>,
    apparence: <>
      <T>Apparence</T>
      <div className="resume-atelier">
        <p className="t2">Ta couverture, ta trame, tes couleurs, ton confort et ton accueil se règlent dans l'atelier, avec un aperçu en direct.</p>
        <button className="btn principal" onClick={() => ouvrirAtelier()}>Ouvrir l'atelier « Chez moi »</button>
      </div>
      <ChoixAmbiance compact />
    </>,
    web: <>
      <T>Capture rapide</T>
      <ReglagesCapture />
      <T>Sources</T>
      <ReglagesSources />
      <T>Sites en pause pendant un focus</T>
      <ReglagesPauses />
      <T>Assistant IA</T>
      <AssistantIA />
    </>,
    appareils: <>
      <T>Transférer entre appareils</T>
      <Transfert />
      <T>Aide</T>
      <div className="guide-reglages">
        <button className="btn" onClick={() => ouvrirGuide({})}><BookOpenCheck className="ico" />Guide des fonctionnalités</button>
        <button className="btn" onClick={() => lancerDemo({ visite: true })}><Compass className="ico" />Visite guidée</button>
      </div>
      <T>À propos</T>
        <p className="t3 a-propos">Grio · tes données restent sur tes appareils. Polices : Inter, Literata, Lexend et polices KaTeX, sous licence SIL Open Font License 1.1. Formules : KaTeX (licence MIT). Icônes : Lucide (licence ISC). Recherche par le sens : potion-multilingual-128M de Minish Lab (licence MIT), téléchargé à la demande. Détail : licences-tierces.txt.</p>
        <details className="accessibilite">
          <summary className="t2">Accessibilité</summary>
          <p className="t2">Grio vise le niveau AA des règles WCAG 2.1 (RGAA). Textes à 4,5:1 au moins sur tous les fonds, vérifiés à chaque version ; navigation au clavier avec focus visible ; cibles de 44 px au doigt ; réglages « contraste élevé » et « couleurs forcées » du système respectés ; police Lexend proposée dans Apparence.</p>
          <p className="t3">Limites connues : le contenu écrit à la main n'a pas encore d'équivalent lu par un lecteur d'écran (la légende et le texte reconnu en tiennent lieu) ; la carte des liens est doublée par la liste des liens ; l'usage avec TalkBack et VoiceOver reste à vérifier.</p>
        </details>

    </>,
  };
  const rubriques = RUBRIQUES.filter((r) => !(mobile && r.id === "web"));

  // Réglages en deux colonnes (J48) : des rubriques à gauche, une seule à la fois à droite.
  return (
    <div className="voile" onMouseDown={(e) => { if (e.target === e.currentTarget) fermer(); }}>
      <div className="dialogue reglages" role="dialog" aria-label="Réglages">
        <nav className="rubriques-reglages" aria-label="Rubriques">
          <h2>Réglages</h2>
          {rubriques.map((r) => (
            <button key={r.id} aria-current={rubrique === r.id ? "page" : undefined} onClick={() => setRubrique(r.id)}><r.Icone className="ico" />{r.nom}</button>
          ))}
        </nav>
        <div className="contenu-reglages">
          <button className="btn icone discret fermer-reglages" onClick={fermer} aria-label="Fermer"><X className="ico" /></button>
          {contenus[rubrique]}
        </div>
      </div>
    </div>
  );
}
