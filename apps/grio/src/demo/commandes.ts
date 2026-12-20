/** Commandes de la démo (J44) : simples événements, sans dépendance vers l'App (pas de cycle d'imports). */
import type { Route } from "../navigation";

export interface DemandeDemo { visite?: boolean; route?: Route }
export const lancerDemo = (d: DemandeDemo = {}) => window.dispatchEvent(new CustomEvent<DemandeDemo>("grio:demo", { detail: d }));
export const quitterDemo = () => window.dispatchEvent(new Event("grio:demo-fin"));

/** Navigation par l'historique, comme le bouton Retour : l'App écoute popstate. */
export function allerVers(r: Route) {
  history.pushState({ route: r }, "");
  window.dispatchEvent(new PopStateEvent("popstate", { state: { route: r } }));
}
