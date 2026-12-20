/**
 * Bac à sable de la démo (J44, ADR 0041) : la démo ne peut RIEN écrire ni rien envoyer.
 * Défense en profondeur :
 *  1. le magasin de la démo n'a pas de persistance (FournisseurEtat bacASable) ;
 *  2. dansApp() répond « non » : chaque module prend son repli en mémoire ;
 *  3. pare-feu IPC : seules quelques commandes de lecture passent, toute autre commande Tauri est refusée ;
 *  4. réseau coupé : fetch refuse toute autre origine (IA, agendas, sites) ;
 *  5. le stockage local est photographié à l'entrée et restauré à la sortie.
 */
type Invoke = (cmd: string, args?: unknown, options?: unknown) => Promise<unknown>;
interface Internes { invoke: Invoke }

/** Commandes sans effet de bord (lecture seule ou calcul) ; les événements restent écoutables. */
export const COMMANDES_LECTURE = new Set(["lire_piece", "sens_etat", "sens_vecteurs"]);

let actif = false;
let invokeOrigine: Invoke | null = null;
let fetchOrigine: typeof fetch | null = null;
let copieStockage: Array<[string, string]> | null = null;

export const estBacASable = () => actif;

const internes = () => (window as unknown as { __TAURI_INTERNALS__?: Internes }).__TAURI_INTERNALS__;

export function entrerBacASable() {
  if (actif) return;
  actif = true;
  try { copieStockage = Object.keys(localStorage).map((k) => [k, localStorage.getItem(k) ?? ""]); } catch { copieStockage = null; }
  const t = internes();
  if (t) {
    invokeOrigine = t.invoke;
    const origine = invokeOrigine;
    t.invoke = (cmd, args, options) =>
      cmd.startsWith("plugin:event|") || COMMANDES_LECTURE.has(cmd)
        ? origine.call(t, cmd, args, options)
        : Promise.reject(new Error(`Démo : « ${cmd} » est désactivé, rien n'est enregistré.`));
  }
  fetchOrigine = window.fetch;
  const f = fetchOrigine;
  window.fetch = (entree: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(typeof entree === "string" ? entree : entree instanceof URL ? entree.href : entree.url, location.href);
    return url.origin === location.origin ? f.call(window, entree, init) : Promise.reject(new TypeError("Démo hors ligne : aucune requête vers l'extérieur."));
  };
}

export function sortirBacASable() {
  if (!actif) return;
  const t = internes();
  if (t && invokeOrigine) t.invoke = invokeOrigine;
  if (fetchOrigine) window.fetch = fetchOrigine;
  if (copieStockage) {
    try { localStorage.clear(); for (const [k, v] of copieStockage) localStorage.setItem(k, v); } catch { /* stockage indisponible */ }
  }
  invokeOrigine = null; fetchOrigine = null; copieStockage = null;
  actif = false;
}
