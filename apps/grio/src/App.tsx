import { lazy, Suspense, useEffect, useState } from "react";
import { Annonce } from "./composants/Annonce";
import { SaisieRapide } from "./composants/SaisieRapide";
import { DialogueEspace, type DemandeEspace } from "./composants/DialogueEspace";
import { PremiersPas } from "./vues/PremiersPas";
import { Coquille } from "./composants/Coquille";
import { nouvelId, useEtat } from "./etat/magasin";
import type { Route } from "./navigation";
import { Aujourdhui } from "./vues/Aujourdhui";
import { Classeur } from "./vues/Classeur";
import { VueEspace } from "./vues/Espace";
import { Planning } from "./vues/Planning";
import { Reviser } from "./vues/Reviser";

// L'éditeur riche (TipTap) n'est chargé qu'à l'ouverture d'une note.
const VueNote = lazy(() => import("./vues/Note").then((m) => ({ default: m.VueNote })));

export function App() {
  const { etat, envoyer } = useEtat();
  const [route, setRoute] = useState<Route>({ nom: "aujourdhui" });
  const [saisie, setSaisie] = useState(false);
  const [demandeEspace, setDemandeEspace] = useState<DemandeEspace | null>(null);

  // Ctrl N (Cmd N sur Mac) : ajouter depuis n'importe quel écran.
  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "n") { e.preventDefault(); setSaisie(true); }
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, []);
  const aller = (r: Route) => {
    setRoute(r);
    document.querySelector(".principal-zone")?.scrollTo(0, 0);
  };

  /** Une note naît toujours dans un espace : celui ouvert, sinon la première matière. */
  const nouvelleNote = (espaceId?: string) => {
    const cible = espaceId ?? (route.nom === "espace" ? route.id : etat.espaces.find((e) => e.type === "matiere")?.id);
    if (!cible) return;
    const id = nouvelId();
    envoyer({ type: "creer_note", note: { id, titre: "", espaceId: cible, texte: "", modifieLe: new Date().toISOString() } });
    aller({ nom: "note", id });
  };

  let contenu;
  switch (route.nom) {
    case "aujourdhui": contenu = etat.espaces.length ? <Aujourdhui aller={aller} ajouter={() => setSaisie(true)} /> : <PremiersPas />; break;
    case "classeur": contenu = etat.espaces.length ? <Classeur onglet={route.onglet} aller={aller} nouvelEspace={(genre) => setDemandeEspace({ genre })} /> : <PremiersPas />; break;
    case "planning": contenu = <Planning />; break;
    case "reviser": contenu = <Reviser aller={aller} />; break;
    case "espace": contenu = <VueEspace id={route.id} aller={aller} nouvelleNote={nouvelleNote} modifier={(id) => setDemandeEspace({ id })} />; break;
    case "note": contenu = <Suspense fallback={null}><VueNote id={route.id} aller={aller} /></Suspense>; break;
  }

  return (
    <>
      <Coquille route={route} aller={aller} ajouter={() => setSaisie(true)} nouvelEspace={(genre) => setDemandeEspace({ genre })}>{contenu}</Coquille>
      {demandeEspace && <DialogueEspace demande={demandeEspace} fermer={() => setDemandeEspace(null)} ouvrir={(id) => aller({ nom: "espace", id })} />}
      {saisie && <SaisieRapide fermer={() => setSaisie(false)} nouvelleNote={() => nouvelleNote()} />}
      <Annonce />
    </>
  );
}
