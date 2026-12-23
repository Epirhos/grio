import { HoteTempsPasse } from "./durees/durees";
import { useSyncPauses } from "./sources/pauses";
import { useSuiviEcriture } from "./ecriture/ecriture";
import { FeuillePartage, usePartage } from "./partage/Partage";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useActualisation } from "./etat/abonnements";
import { useCaptures } from "./capture/useCaptures";
import { PanneauSources } from "./sources/PanneauSources";
import { useRappels } from "./rappels/useRappels";
import { PropositionRappels } from "./rappels/Rappels";
import { Impression } from "./export/Impression";
import { HoteRevue } from "./revue/Revue";
import { useFermeture } from "./capture/Fermeture";
import { Annonce } from "./composants/Annonce";
import { SaisieRapide } from "./composants/SaisieRapide";
import { PremiersPas } from "./vues/PremiersPas";
import { Coquille } from "./composants/Coquille";
import { noteVide, suggererRangement, titreAutomatique } from "@grio/core";
import { nouvelId, useEtat } from "./etat/magasin";
import { ChoixNote } from "./composants/ChoixNote";
import { FicheTache } from "./composants/FicheTache";
import { Reglages } from "./composants/Reglages";
import { Atelier } from "./composants/Atelier";
import { MenuContexte } from "./composants/MenuContexte";
import { DepotFichiers } from "./import/Depot";
import { Infobulles } from "./composants/Infobulles";
import { AideContextuelle, Guide, type DemandeGuide } from "./guide/Guide";
import { Focus } from "./composants/Focus";
import { FicheContexte } from "./etat/fiche";
import { Taches } from "./vues/Taches";
import type { Route } from "./navigation";
import { Aujourdhui } from "./vues/Aujourdhui";
import { Classeur } from "./vues/Classeur";
import { VueEspace } from "./vues/Espace";
import { Planning } from "./vues/Planning";
import { Reviser } from "./vues/Reviser";
import { useCompagnon } from "./compagnon/useCompagnon";

// L'éditeur riche (TipTap) n'est chargé qu'à l'ouverture d'une note.
const VueNote = lazy(() => import("./vues/Note").then((m) => ({ default: m.VueNote })));

export function App() {
  const { etat, envoyer } = useEtat();
  useActualisation(true);
  useCaptures();
  useRappels();
  useSyncPauses();
  useSuiviEcriture();
  const fermeture = useFermeture();
  const [route, setRoute] = useState<Route>({ nom: "aujourdhui" });
  const [saisie, setSaisie] = useState(false);
  const [saisieInitiale, setSaisieInitiale] = useState<string | undefined>(undefined);
  const [partage, finPartage] = usePartage();
  useCompagnon();
  useEffect(() => {
    const ouvrir = () => setSaisie(true);
    window.addEventListener("grio:saisie-rapide", ouvrir);
    return () => window.removeEventListener("grio:saisie-rapide", ouvrir);
  }, []);
  const [recherche, setRecherche] = useState(false);
  const [ficheId, setFicheId] = useState<string | null>(null);
  const [reglages, setReglages] = useState(false);
  const [atelier, setAtelier] = useState<{ section?: string } | null>(null);
  const [guide, setGuide] = useState<DemandeGuide | null>(null);
  useEffect(() => {
    const ouvrir = () => setReglages(true);
    const ouvrirAtelier = (e: Event) => { setReglages(false); setAtelier({ ...((e as CustomEvent<{ section?: string }>).detail ?? {}) }); };
    window.addEventListener("grio:reglages", ouvrir);
    window.addEventListener("grio:atelier", ouvrirAtelier);
    const ouvrirGuide = (e: Event) => { setReglages(false); setGuide({ ...((e as CustomEvent<DemandeGuide>).detail ?? {}) }); };
    // F1 ou Ctrl / : le guide, depuis n'importe où.
    const toucheGuide = (e: KeyboardEvent) => { if (e.key === "F1" || ((e.ctrlKey || e.metaKey) && e.key === "/")) { e.preventDefault(); setGuide({}); } };
    window.addEventListener("grio:guide", ouvrirGuide);
    window.addEventListener("keydown", toucheGuide);
    return () => { window.removeEventListener("grio:reglages", ouvrir); window.removeEventListener("grio:atelier", ouvrirAtelier); window.removeEventListener("grio:guide", ouvrirGuide); window.removeEventListener("keydown", toucheGuide); };
  }, []);
  const nouvelleNoteRef = useRef<() => void>(() => {});

  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      // Ctrl N : nouvelle note (action principale) ; Ctrl Maj N : tâche ou créneau.
      // preventDefault : la webview ouvrirait sinon une nouvelle fenêtre.
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "n") {
        e.preventDefault();
        if (e.shiftKey) setSaisie(true);
        else nouvelleNoteRef.current();
      }
      // Ctrl K : retrouver une note de n'importe où (pas Ctrl P : impression dans la webview).
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setRecherche(true);
      }
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, []);
  const aller = (r: Route) => {
    // Quitter une note restée vide la supprime sans rien demander (elle n'a jamais été écrite sur le disque).
    if (route.nom === "note" && !(r.nom === "note" && r.id === route.id)) {
      const quittee = etat.notes.find((n) => n.id === route.id);
      if (quittee && noteVide(quittee)) envoyer({ type: "supprimer_note", id: quittee.id });
      // Titre vide (ou encore automatique) : Grio le remplit à la fermeture (J46).
      else if (quittee && (!quittee.titre.trim() || quittee.titreAuto)) {
        const t = titreAutomatique(quittee.texte, quittee.creeLe);
        if (t !== quittee.titre) envoyer({ type: "titre_auto", id: quittee.id, titre: t });
      }
    }
    setRoute(r);
    // Historique du navigateur = bouton Retour d'Android (et de la souris) : il revient dans Grio.
    if (JSON.stringify(r) !== JSON.stringify(route)) history.pushState({ route: r }, "");
    document.querySelector(".principal-zone")?.scrollTo(0, 0);
  };
  const routeRef = useRef(route);
  routeRef.current = route;
  useEffect(() => {
    history.replaceState({ route: routeRef.current }, "");
    const retour = (e: PopStateEvent) => {
      const r = (e.state as { route?: Route } | null)?.route;
      // Un panneau ouvert se ferme d'abord.
      setFicheId(null); setReglages(false);
      if (r) setRoute(r);
    };
    window.addEventListener("popstate", retour);
    return () => window.removeEventListener("popstate", retour);
  }, []);

  /**
   * Nouvelle note, en 1 clic. Rangement :
   * - depuis la page d'un espace : cet espace (choix explicite de l'élève) ;
   * - pendant un créneau en cours : ce cours est seulement PROPOSÉ ;
   * - sinon : « À ranger », avec la rangée « Ranger dans » (clic 2).
   */
  const nouvelleNote = (espaceId?: string) => {
    const maintenant = new Date();
    const explicite = espaceId ?? (route.nom === "espace" ? route.id : undefined);
    const enCours = etat.creneaux.find((c) => c.espaceId && Date.parse(c.debut) <= maintenant.getTime() && maintenant.getTime() < Date.parse(c.fin));
    const certain = explicite ? undefined : suggererRangement(etat.espaces, etat.creneaux, etat.notes, maintenant).certain;
    const id = nouvelId();
    const cible = explicite ?? certain;
    envoyer({ type: "creer_note", note: {
      id, titre: "", texte: "", modifieLe: maintenant.toISOString(), creeLe: maintenant.toISOString(),
      ...(cible ? { espaceId: cible } : {}),
      ...(!explicite && certain ? { propose: true } : {}),
      ...(enCours ? { creneauId: enCours.id } : {}),
    } });
    aller({ nom: "note", id });
  };

  nouvelleNoteRef.current = () => nouvelleNote();

  let contenu;
  switch (route.nom) {
    case "aujourdhui": contenu = etat.espaces.length ? <Aujourdhui aller={aller} ajouter={() => setSaisie(true)} /> : <PremiersPas />; break;
    case "classeur": contenu = etat.espaces.length ? <Classeur onglet={route.onglet} aller={aller} /> : <PremiersPas />; break;
    case "planning": contenu = <Planning aller={aller} />; break;
    case "reviser": contenu = <Reviser aller={aller} />; break;
    case "espace": contenu = <VueEspace id={route.id} aller={aller} nouvelleNote={nouvelleNote} />; break;
    case "taches": contenu = <Taches ajouter={() => setSaisie(true)} />; break;
    case "note": contenu = <Suspense fallback={null}><VueNote id={route.id} aller={aller} /></Suspense>; break;
  }

  return (
    <>
      <FicheContexte.Provider value={setFicheId}>
      <Coquille route={route} aller={aller} ajouter={() => setSaisie(true)} nouvelleNote={() => nouvelleNote()}>{contenu}</Coquille>
      {saisie && <SaisieRapide fermer={() => { setSaisie(false); setSaisieInitiale(undefined); }} nouvelleNote={() => nouvelleNote()} {...(saisieInitiale ? { initial: saisieInitiale } : {})} />}
      <Infobulles />
      <MenuContexte />
      <DepotFichiers ouvrir={(id) => aller({ nom: "note", id })} />
      {atelier && <Atelier section={atelier.section} fermer={() => setAtelier(null)} />}
      {guide && (guide.panneau && guide.vue ? <AideContextuelle vue={guide.vue} fermer={() => setGuide(null)} /> : <Guide fiche={guide.fiche} fermer={() => setGuide(null)} />)}
      {partage && <FeuillePartage lu={partage} fermer={finPartage} ouvrirNote={(id) => aller({ nom: "note", id })} saisir={(t) => { setSaisieInitiale(t); setSaisie(true); }} />}
      {ficheId && <FicheTache key={ficheId} id={ficheId} fermer={() => setFicheId(null)} aller={aller} />}
      {reglages && <Reglages fermer={() => setReglages(false)} />}
      {fermeture}
      <PropositionRappels />
      <Impression />
      <HoteRevue aller={aller} />
      <PanneauSources noteId={route.nom === "note" ? route.id : undefined} />
      </FicheContexte.Provider>
      {recherche && <ChoixNote web etiquette="Retrouver une note" choisir={(id) => { setRecherche(false); aller({ nom: "note", id }); }} fermer={() => setRecherche(false)} />}
      <Focus />
      <Annonce />
      <HoteTempsPasse />
    </>
  );
}
