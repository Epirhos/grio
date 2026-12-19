/** Ouvrir la fiche d'une tâche depuis n'importe quel écran. */
import { createContext, useContext } from "react";

export const FicheContexte = createContext<(id: string) => void>(() => {});
export const useOuvrirTache = () => useContext(FicheContexte);
