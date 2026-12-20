/**
 * Moteurs de dictée (J45, ADR 0042). Rien ne quitte l'appareil sans l'accord explicite de l'élève :
 * - « appareil » : reconnaissance Android sur le téléphone, hors ligne (plugin « voix ») ;
 * - « en-ligne » : service de reconnaissance du navigateur, seulement après accord (l'audio part chez l'éditeur) ;
 * - « clavier » : la dictée du système ; Grio ne transcrit pas, il explique le geste.
 * Aucun audio n'est gardé par Grio ; seul le texte revient.
 */
import { invoke, addPluginListener, type PluginListener } from "@tauri-apps/api/core";
import { SILENCE_MAX_MS, choisirMoteur, plateformeDe, type MoteurVoix, type Plateforme } from "@grio/core";
import { estBacASable } from "../demo/bacasable";

const CLE = "grio.voix";
interface ReglageVoix { enLigne: boolean; le?: string }

export const plateforme: Plateforme = plateformeDe(navigator.userAgent);
const dansTauri = () => "__TAURI_INTERNALS__" in window;

export function accordEnLigne(): boolean {
  try { return (JSON.parse(localStorage.getItem(CLE) ?? "{}") as ReglageVoix).enLigne === true; } catch { return false; }
}
export function reglerAccordEnLigne(oui: boolean) {
  localStorage.setItem(CLE, JSON.stringify(oui ? { enLigne: true, le: new Date().toISOString() } : { enLigne: false }));
  window.dispatchEvent(new Event("grio:voix-reglage"));
}

type Reco = {
  lang: string; continuous: boolean; interimResults: boolean; maxAlternatives: number;
  start(): void; stop(): void; abort(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};
const RecoWeb = (): (new () => Reco) | undefined =>
  (window as unknown as { SpeechRecognition?: new () => Reco; webkitSpeechRecognition?: new () => Reco }).SpeechRecognition
  ?? (window as unknown as { webkitSpeechRecognition?: new () => Reco }).webkitSpeechRecognition;

/** Le service en ligne existe-t-il ? Seulement dans un vrai navigateur : les vues de l'app (WebView2,
 *  WKWebView, WebKitGTK, Android) déclarent l'API sans la faire fonctionner. Dans la démo : coupé. */
export const enLigneDisponible = () => !estBacASable() && !dansTauri() && plateforme !== "android" && plateforme !== "ios" && !!RecoWeb();

/** Windows, dans l'app : Grio ouvre lui-même la dictée de Windows (Windows + H) dans le champ actif. */
export const dicteeSystemePossible = () => plateforme === "windows" && dansTauri() && !estBacASable();
export const ouvrirDicteeSysteme = () => invoke("dicter_systeme");

let appareilCache: boolean | null = null;
export async function appareilDisponible(): Promise<boolean> {
  if (appareilCache !== null) return appareilCache;
  if (plateforme !== "android" || !dansTauri()) return (appareilCache = false);
  try { appareilCache = (await invoke<{ appareil: boolean }>("plugin:voix|disponible")).appareil === true; } catch { appareilCache = false; }
  return appareilCache;
}

export async function moteurActuel(): Promise<MoteurVoix> {
  return choisirMoteur({ appareil: await appareilDisponible(), enLigne: enLigneDisponible() }, accordEnLigne());
}

export interface Rappels {
  /** Texte provisoire (montré en gris, jamais inséré). */
  partiel: (t: string) => void;
  /** Morceau fini, à nettoyer puis insérer. */
  fini: (t: string) => void;
  /** Fin de l'écoute ; `erreur` dit pourquoi, en clair. */
  fin: (erreur?: string) => void;
}
export interface Ecoute { arreter: () => void }

const MESSAGES: Record<string, string> = {
  "not-allowed": "Le micro est refusé. Autorise-le dans les réglages du système, ou utilise la dictée du clavier.",
  "service-not-allowed": "Le service de dictée n'est pas disponible ici. Utilise la dictée du clavier.",
  network: "Le service de dictée en ligne ne répond pas. Utilise la dictée du clavier.",
  "audio-capture": "Aucun micro trouvé.",
  "language-not-supported": "Le français n'est pas disponible pour la dictée sur cet appareil.",
};

/** Lance l'écoute avec le moteur donné (jamais « clavier » : celui-là n'écoute pas). */
export function ecouter(moteur: Exclude<MoteurVoix, "clavier">, r: Rappels): Ecoute {
  return moteur === "appareil" ? ecouterAppareil(r) : ecouterEnLigne(r);
}

function ecouterEnLigne(r: Rappels): Ecoute {
  const C = RecoWeb();
  if (!C || !accordEnLigne()) { r.fin("Dictée en ligne non autorisée."); return { arreter: () => {} }; }
  const reco = new C();
  reco.lang = "fr-FR"; reco.continuous = true; reco.interimResults = true; reco.maxAlternatives = 1;
  let silence = 0, erreur: string | undefined, fini = false;
  const relancer = () => { window.clearTimeout(silence); silence = window.setTimeout(() => reco.stop(), SILENCE_MAX_MS); };
  // Garde-fou : une écoute ne dure jamais plus de 2 minutes.
  const plafond = window.setTimeout(() => reco.stop(), 120000);
  reco.onresult = (e) => {
    relancer();
    let provisoire = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const res = e.results[i]!, t = res[0]?.transcript ?? "";
      if (res.isFinal) r.fini(t); else provisoire += t;
    }
    r.partiel(provisoire);
  };
  reco.onerror = (e) => { if (e.error !== "no-speech" && e.error !== "aborted") erreur = MESSAGES[e.error] ?? "La dictée s'est arrêtée."; };
  reco.onend = () => { if (fini) return; fini = true; window.clearTimeout(silence); window.clearTimeout(plafond); r.partiel(""); r.fin(erreur); };
  try { reco.start(); relancer(); } catch { fini = true; window.clearTimeout(plafond); r.fin("La dictée n'a pas pu démarrer."); }
  return { arreter: () => { try { reco.stop(); } catch { /* déjà arrêtée */ } } };
}

function ecouterAppareil(r: Rappels): Ecoute {
  let ecouteur: PluginListener | null = null, fini = false;
  const terminer = (erreur?: string) => { if (fini) return; fini = true; void ecouteur?.unregister(); r.partiel(""); r.fin(erreur); };
  void addPluginListener<{ texte: string }>("voix", "partiel", (p) => r.partiel(String(p.texte ?? "").slice(0, 2000)))
    .then((l) => { ecouteur = l; if (fini) void l.unregister(); }).catch(() => {});
  invoke<{ texte?: string }>("plugin:voix|ecouter", { silenceMs: SILENCE_MAX_MS })
    .then((res) => { if (res?.texte) r.fini(String(res.texte).slice(0, 2000)); terminer(); })
    .catch((e) => terminer(typeof e === "string" ? e : "La dictée s'est arrêtée."));
  return { arreter: () => { void invoke("plugin:voix|arreter").catch(() => {}); } };
}

/** Petits sons de début et de fin, synthétisés (aucun fichier, aucun réseau). */
let audio: AudioContext | null = null;
export function bip(montant: boolean) {
  try {
    audio ??= new AudioContext();
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
    o.type = "sine";
    o.frequency.setValueAtTime(montant ? 660 : 880, t);
    o.frequency.linearRampToValueAtTime(montant ? 880 : 660, t + 0.09);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.06, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(g).connect(audio.destination);
    o.start(t); o.stop(t + 0.13);
  } catch { /* pas de son : l'indicateur visuel suffit */ }
}
