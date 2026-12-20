/**
 * Réglages « Assistant IA » (J10, ADR 0008). Grio ne parle jamais lui-même à une IA :
 * un assistant installé par l'élève (Claude Desktop…) lit le coffre via le serveur MCP
 * de Grio, en lecture seule, seulement si l'élève l'a activé ici.
 */
import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { VERSION_SERVEUR_MCP } from "@grio/core";
import { useEtat } from "../etat/magasin";
import { dansApp } from "../etat/stockage";
import type { ReglagesIA } from "../etat/types";
import { Pastille } from "./communs";

interface Acces { date: string; outil: string; parametres: Record<string, unknown>; resultat: "lu" | "refuse" | "erreur"; elements: number; serveur?: string; tokens?: number }

const NOMS_OUTILS: Record<string, string> = {
  lister_cours: "a listé tes cours", chercher_notes: "a cherché dans tes notes", lire_note: "a lu une note",
  lister_taches: "a lu tes tâches", emploi_du_temps: "a lu ton Planning", revisions_du_jour: "a lu tes révisions du jour",
  reveler_reponse: "a révélé une réponse",
};
const heure = (iso: string) => new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
const jourHeure = (iso: string) => new Date(iso).toLocaleString("fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function AssistantIA() {
  const { etat, envoyer } = useEtat();
  const ia = etat.ia;
  const [lecture, setLecture] = useState(false);
  const poser = (r: ReglagesIA) => envoyer({ type: "reglages_ia", ia: r });

  if (!ia?.actif) {
    return (
      <section className="assistant-ia">
        {!lecture ? (
          <>
            <p className="t2 aide">Désactivé. Grio n'envoie rien à personne.</p>
            <button className="btn" onClick={() => setLecture(true)}>Connecter un assistant…</button>
          </>
        ) : (
          <div className="information-ia">
            <p><b>Ce que ça permet.</b> Un assistant que tu installes (Claude Desktop, par exemple) pourra <b>lire</b> les notes, tâches, Planning et cartes des cours que tu choisis, pour t'aider à t'organiser ou t'interroger. Il ne peut <b>rien modifier</b>.</p>
            <p><b>Ce qui sort de ton ordinateur.</b> Ce que l'assistant lit est envoyé au fournisseur de cette IA (Anthropic pour Claude, par exemple) pour qu'il te réponde, selon ses propres conditions. Grio, lui, n'envoie rien.</p>
            <p><b>Jamais transmis.</b> Les notes marquées « Privée » et les cours que tu ne partages pas. Même dans une note partagée, Grio masque les mots de passe, clés, IBAN, numéros de carte, adresses e-mail et numéros de téléphone.</p>
            <p><b>Sobre.</b> Grio n'envoie que le nécessaire : des extraits plutôt que des notes entières, sans mise en forme inutile. Moins de données qui sortent, des réponses plus rapides, moins d'énergie.</p>
            <p><b>Âge.</b> Chaque assistant fixe son âge minimum (Claude.ai : 18 ans). Si tu es mineur, parles-en à un parent avant de l'activer.</p>
            <p><b>Prudence.</b> Si ton assistant a aussi accès au web ou à d'autres outils, un texte piégé (dans une note copiée d'Internet, par exemple) pourrait essayer de lui faire envoyer tes notes ailleurs. Grio marque tout ce qu'il transmet comme simple donnée, mais évite de combiner Grio avec des outils capables d'écrire sur le web.</p>
            <p className="t3">Chaque lecture est notée dans un journal visible ici, conservé 30 jours.</p>
            <div className="rangee-boutons">
              <button className="btn principal" onClick={() => poser({ actif: true, cours: "tous", accepteLe: new Date().toISOString() })}>Activer en lecture seule</button>
              <button className="btn discret" onClick={() => setLecture(false)}>Pas maintenant</button>
            </div>
          </div>
        )}
      </section>
    );
  }

  const choisis = ia.cours === "tous" ? null : ia.cours;
  const examen = ia.examenJusqua && Date.parse(ia.examenJusqua) > Date.now() ? ia.examenJusqua : undefined;
  const couper = (ms: number | "soir") => {
    const d = new Date();
    if (ms === "soir") d.setHours(23, 59, 0, 0); else d.setTime(d.getTime() + ms);
    poser({ ...ia, examenJusqua: d.toISOString() });
  };
  const lever = () => { const { examenJusqua: _e, ...reste } = ia; poser(reste); };

  return (
    <section className="assistant-ia">
      <label className="interrupteur large"><input type="checkbox" checked onChange={() => poser({ ...ia, actif: false })} />Accès en lecture seule activé</label>

      <span className="sous-etiquette">Cours partagés</span>
      <div className="segments petit" role="group" aria-label="Cours partagés">
        <button aria-pressed={!choisis} onClick={() => poser({ ...ia, cours: "tous" })}>Tous</button>
        <button aria-pressed={!!choisis} onClick={() => poser({ ...ia, cours: choisis ?? etat.espaces.map((e) => e.id) })}>Choisir</button>
      </div>
      {choisis && (
        <div className="coches">
          {etat.espaces.map((e) => (
            <label key={e.id}><input type="checkbox" checked={choisis.includes(e.id)}
              onChange={(ev) => poser({ ...ia, cours: ev.target.checked ? [...choisis, e.id] : choisis.filter((x) => x !== e.id) })} />
              <Pastille espace={e} />{e.nom}</label>
          ))}
          <p className="t3">Les notes « À ranger » ne sont partagées qu'avec « Tous ».</p>
        </div>
      )}

      <span className="sous-etiquette">Mode examen</span>
      {examen ? (
        <div className="suggestion"><span>Accès coupé jusqu'à {jourHeure(examen)}.</span><button className="btn" onClick={lever}>Rétablir</button></div>
      ) : (
        <div className="puces">
          <button className="puce" onClick={() => couper(3_600_000)}>Couper 1 h</button>
          <button className="puce" onClick={() => couper(3 * 3_600_000)}>3 h</button>
          <button className="puce" onClick={() => couper("soir")}>Jusqu'à ce soir</button>
        </div>
      )}
      <p className="t3">Un engagement envers toi-même : l'assistant ne peut plus lire Grio, mais rien n'empêche d'utiliser une IA ailleurs.</p>

      <Configuration />
      <Journal />
    </section>
  );
}

/** Extension de bureau (J16, ADR 0014) : installation en un clic, puis attente du premier contact. */
function Configuration() {
  const [age, setAge] = useState(false);
  const [attente, setAttente] = useState<number | null>(null);
  const [contact, setContact] = useState<Acces | null>(null);
  const [erreur, setErreur] = useState("");

  // Dernier contact connu (le journal contient la version du serveur).
  const relire = () => {
    if (!dansApp()) return Promise.resolve(null);
    return invoke<string[]>("journal_ia").then((l) => {
      const derniers = l.map((x) => JSON.parse(x) as Acces).filter((a) => a.serveur);
      return derniers[derniers.length - 1] ?? null;
    }, () => null);
  };
  useEffect(() => { void relire().then(setContact); }, []);
  // En attente : on relit le journal toutes les 3 s jusqu'au premier appel de l'assistant.
  useEffect(() => {
    if (attente === null) return;
    const t = setInterval(() => {
      void relire().then((c) => { if (c && Date.parse(c.date) >= attente) { setContact(c); setAttente(null); } });
    }, 3000);
    return () => clearInterval(t);
  }, [attente]);

  const installer = () => {
    setErreur("");
    invoke("installer_extension_ia").then(() => setAttente(Date.now() - 1000), (e: unknown) => setErreur(typeof e === "string" ? e : "Impossible d'ouvrir l'extension."));
  };
  const aJour = contact?.serveur === VERSION_SERVEUR_MCP;

  return (
    <div className="config-ia">
      <span className="sous-etiquette">Assistant de bureau (Claude Desktop)</span>
      {contact && attente === null && (
        <p className="message-calme" role="status">
          {aJour ? `Branché · dernier contact ${jourHeure(contact.date)}.` : "Une ancienne version de l'extension est installée."}
        </p>
      )}
      {attente !== null ? (
        <div className="message-calme attente-ia" role="status">
          <b>En attente du premier contact…</b>
          <ol className="t2">
            <li>Dans la fenêtre de Claude Desktop, confirme l'installation de « Grio ».</li>
            <li>Demande-lui : « Quels sont mes cours dans Grio ? »</li>
          </ol>
          <button className="btn discret petit" onClick={() => setAttente(null)}>Annuler</button>
        </div>
      ) : (!contact || !aJour) && (
        <>
          <label className="interrupteur large"><input type="checkbox" checked={age} onChange={(e) => setAge(e.target.checked)} />J'ai l'âge minimum demandé par mon assistant (Claude : 18 ans)</label>
          <div className="rangee-boutons">
            <button className="btn principal" disabled={!age || !dansApp()} onClick={installer}>{contact ? "Mettre à jour l'extension" : "Installer dans Claude Desktop"}</button>
            <button className="btn discret" disabled={!age || !dansApp()} onClick={() => invoke("montrer_extension_ia").catch(() => setErreur("Impossible d'afficher le fichier."))}>Afficher le fichier</button>
          </div>
          <p className="t3">Pas besoin d'installer Node.js. Claude Desktop te demandera de confirmer.</p>
        </>
      )}
      {erreur && <p className="message-calme" role="status">{erreur}</p>}
      {!dansApp() && <p className="t3">L'installation se fait depuis l'application Grio installée.</p>}
      <details>
        <summary className="t2">Retirer l'extension</summary>
        <p className="t2">Dans Claude Desktop : Réglages › Extensions › Grio › Désinstaller. Ou, plus simple, désactive l'accès ci-dessus : l'extension ne peut alors plus rien lire.</p>
      </details>
      <ConfigurationManuelle />
    </div>
  );
}

function ConfigurationManuelle() {
  const [infos, setInfos] = useState<{ serveur: string | null; coffre: string } | null>(null);
  const [copie, setCopie] = useState(false);
  useEffect(() => { if (dansApp()) invoke<{ serveur: string | null; coffre: string }>("infos_mcp").then(setInfos, () => setInfos(null)); }, []);
  const serveur = infos?.serveur ?? "<chemin de grio-mcp.js>";
  const coffre = infos?.coffre ?? "<dossier du coffre>";
  const json = JSON.stringify({ mcpServers: { grio: { command: "node", args: [serveur, "--coffre", coffre] } } }, null, 2);
  return (
    <details>
      <summary className="t2">Autres assistants (configuration manuelle)</summary>
      <ol className="t2">
        <li>Installe Node.js (une seule fois).</li>
        <li>Ajoute ce serveur MCP dans la configuration de ton assistant.</li>
      </ol>
      <pre>{json}</pre>
      <button className="btn" onClick={() => navigator.clipboard.writeText(json).then(() => { setCopie(true); setTimeout(() => setCopie(false), 2000); })}>{copie ? "Copié" : "Copier la configuration"}</button>
    </details>
  );
}

function Journal() {
  const [acces, setAcces] = useState<Acces[] | null>(null);
  const charger = () => {
    if (!dansApp()) { setAcces([]); return; }
    invoke<string[]>("journal_ia").then((l) => setAcces(l.map((x) => JSON.parse(x) as Acces).reverse()), () => setAcces([]));
  };
  useEffect(charger, []);
  if (!acces) return null;
  const debut = new Date(); debut.setHours(0, 0, 0, 0);
  const auj = acces.filter((a) => Date.parse(a.date) >= debut.getTime());
  const lus = auj.filter((a) => a.resultat === "lu");
  const tokens = lus.reduce((s, a) => s + (a.tokens ?? 0), 0);
  const k = (n: number) => (n >= 1000 ? `${String(Math.round(n / 100) / 10).replace(".", ",")} k` : String(n));
  return (
    <div className="journal-ia">
      <span className="sous-etiquette">Ce que l'assistant a lu</span>
      <p className="t2">{auj.length === 0 ? "Rien aujourd'hui." : `Aujourd'hui : ${lus.length} lecture${lus.length > 1 ? "s" : ""}${auj.length > lus.length ? `, ${auj.length - lus.length} refusée${auj.length - lus.length > 1 ? "s" : ""}` : ""}${tokens ? `, ~${k(tokens)} tokens envoyés` : ""}.`}</p>
      {acces.length > 0 && (
        <>
          <ul className="lignes-journal">
            {acces.slice(0, 12).map((a, i) => (
              <li key={i}><span className="t3">{heure(a.date)}</span> {NOMS_OUTILS[a.outil] ?? a.outil}
                {typeof a.parametres.requete === "string" ? ` « ${a.parametres.requete} »` : ""}
                {a.resultat === "refuse" ? " · refusé" : a.resultat === "erreur" ? " · rien trouvé" : a.elements > 1 ? ` · ${a.elements} éléments` : ""}
                {a.tokens ? <span className="t3"> · ~{k(a.tokens)} tokens</span> : null}</li>
            ))}
          </ul>
          <button className="btn discret" onClick={() => invoke("effacer_journal_ia").then(charger)}>Effacer le journal</button>
        </>
      )}
      <p className="t3">Conservé 30 jours, sur ton ordinateur seulement.</p>
    </div>
  );
}
