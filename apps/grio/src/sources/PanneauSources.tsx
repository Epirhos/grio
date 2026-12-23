/**
 * Panneau Sources (J20, ADR 0017) : un site à côté de la note, sur ordinateur.
 * La page est une vue web native posée sur l'emplacement `.vue-web` ; elle se met en pause
 * (cachée, remplacée par une carte) dès qu'un dialogue Grio s'ouvre, sinon elle le recouvrirait.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { ArrowLeft, ArrowRight, BookmarkPlus, ExternalLink, FileText, Globe, Maximize2, Minimize2, Plus, Quote, RotateCw, Star, X } from "lucide-react";
import { extraitValide, pageEnMarkdown, sourcesDeNote, type BlocPage, type Extrait, type Moteur } from "@grio/core";
import { nouvelId, useEtat } from "../etat/magasin";
import { annoncer } from "../composants/Annonce";
import { lireSources, majSources, ouvrirDocumentSources, ouvrirSources, useSources, type DocumentJoint } from "./etat";
import { resoudre } from "./resoudre";
import { ChoixMoteur } from "./ChoixMoteur";
import { DialogueCitation } from "./DialogueCitation";

const CLE_LARGEUR = "grio.sources.largeur";
const sansAncre = (u: string) => u.split("#")[0] ?? u;
const erreur = (e: unknown) => annoncer(typeof e === "string" ? e : "Sources n'a pas pu afficher la page.");

export function PanneauSources({ noteId }: { noteId: string | undefined }) {
  const { etat, envoyer } = useEtat();
  const s = useSources();
  const [largeur, setLargeur] = useState(() => Number(localStorage.getItem(CLE_LARGEUR)) || 0.33);
  const [adresse, setAdresse] = useState("");
  const [moteur, setMoteur] = useState(false);
  const [pause, setPause] = useState(false);
  const [extrait, setExtrait] = useState<Extrait | null>(null);
  const [proposition, setProposition] = useState<{ genre: "fenetre" | "telechargement"; url: string } | null>(null);
  const [siteEnPause, setPauseSite] = useState<{ domaine: string; url: string } | null>(null);
  const zone = useRef<HTMLDivElement>(null);
  /** Onglets (J48) : une seule vue native, chaque onglet garde son adresse et son titre. */
  const [onglets, setOnglets] = useState<{ id: number; url: string; titre: string; document?: DocumentJoint }[]>([{ id: 1, url: "", titre: "" }]);
  const [actif, setActif] = useState(1);
  /** Agrandi (J48) : le site prend la place de la note ; la note reste en bas pour continuer d'écrire. */
  const [agrandi, setAgrandi] = useState(false);
  const cree = useRef(false);
  const note = etat.notes.find((n) => n.id === noteId);
  const noteRef = useRef(note);
  noteRef.current = note;
  const etatRef = useRef(etat);
  etatRef.current = etat;

  useEffect(() => { largeurRef.current = largeur; document.documentElement.style.setProperty("--largeur-sources", `${(largeur * 100).toFixed(1)}vw`); }, [largeur]);
  useEffect(() => { if (!s.chargement) setAdresse(s.url); }, [s.url, s.chargement]);
  // L'onglet actif suit la page affichée.
  useEffect(() => { setOnglets((os) => os.map((o) => (o.id !== actif ? o : o.document ? { ...o, titre: o.document.nom } : { ...o, url: s.url, titre: s.titre }))); }, [s.url, s.titre, actif]);
  useEffect(() => {
    document.body.classList.toggle("sources-agrandi", s.ouvert && agrandi);
    if (!(s.ouvert && agrandi)) return;
    // La bande de la note s'ouvre quand on y écrit, se fait discrète sinon.
    const dedans = (e: FocusEvent) => document.body.classList.toggle("saisie-active", !!(e.target as Element | null)?.closest?.(".principal-zone"));
    // Clic dans la page web : la fenêtre Grio perd le focus, la bande se replie.
    const dehors = () => document.body.classList.remove("saisie-active");
    window.addEventListener("focusin", dedans);
    window.addEventListener("blur", dehors);
    return () => { window.removeEventListener("focusin", dedans); window.removeEventListener("blur", dehors); document.body.classList.remove("sources-agrandi", "saisie-active"); };
  }, [s.ouvert, agrandi]);
  const choisirOnglet = (id: number) => {
    const o = onglets.find((x) => x.id === id);
    if (!o || id === actif) return;
    setActif(id);
    if (o.document) ouvrirDocumentSources(o.document);
    else if (o.url) ouvrirSources(o.url); else majSources({ url: "", titre: "", chargement: false });
  };
  const nouvelOnglet = (url = "") => {
    const id = Math.max(...onglets.map((o) => o.id)) + 1;
    setOnglets((os) => [...os, { id, url, titre: "" }].slice(-8));
    setActif(id);
    if (url) ouvrirSources(url); else majSources({ url: "", titre: "", chargement: false });
  };
  const fermerOnglet = (id: number) => {
    if (onglets.length === 1) { fermer(); return; }
    const i = onglets.findIndex((o) => o.id === id);
    const reste = onglets.filter((o) => o.id !== id);
    setOnglets(reste);
    if (id === actif) { const o = reste[Math.max(0, i - 1)]!; setActif(o.id); if (o.document) ouvrirDocumentSources(o.document); else if (o.url) ouvrirSources(o.url); else majSources({ url: "", titre: "", chargement: false }); }
  };

  // Rectangle de l'emplacement, en pixels CSS de la fenêtre.
  const rect = () => {
    const r = zone.current?.getBoundingClientRect();
    return r ? { x: r.left, y: r.top, largeur: r.width, hauteur: r.height } : null;
  };

  // Ouvrir / naviguer quand l'adresse demandée change.
  // Seulement sur demande de l'élève : les navigations dans la page ne font que mettre à jour l'adresse.
  useLayoutEffect(() => {
    const url = s.demande.url, doc = s.demande.document;
    if (!s.ouvert || (!url && !doc)) return;
    const r = rect();
    if (!r) return;
    if (doc) {
      // Un document a son onglet : on y revient s'il est déjà ouvert.
      setOnglets((os) => {
        const deja = os.find((o) => o.document?.id === doc.id);
        if (deja) { setActif(deja.id); return os; }
        const vide = os.find((o) => o.id === actif && !o.url && !o.document);
        const id = vide ? vide.id : Math.max(...os.map((o) => o.id)) + 1;
        setActif(id);
        return vide ? os.map((o) => (o.id === id ? { ...o, document: doc, titre: doc.nom } : o)) : [...os, { id, url: "", titre: doc.nom, document: doc }].slice(-8);
      });
      cree.current = true;
      void invoke("sources_ouvrir_document", { id: doc.id, extension: doc.ext, ...r }).catch((e) => { erreur(e); majSources({ chargement: false }); });
      return;
    }
    const p = cree.current ? invoke("sources_aller", { url }) : invoke("sources_ouvrir", { url, ...r });
    cree.current = true;
    p.catch((e) => { cree.current = false; erreur(e); });
  }, [s.ouvert, s.demande.n]);

  // Suivre la taille de l'emplacement.
  useEffect(() => {
    if (!s.ouvert || !zone.current) return;
    const placer = () => { const r = rect(); if (r && cree.current) void invoke("sources_placer", r).catch(() => {}); };
    const o = new ResizeObserver(placer);
    o.observe(zone.current);
    window.addEventListener("resize", placer);
    return () => { o.disconnect(); window.removeEventListener("resize", placer); };
  }, [s.ouvert]);

  // Pause pendant un dialogue Grio (la vue native passerait au-dessus).
  useEffect(() => {
    if (!s.ouvert) return;
    // Tout ce qui passe au-dessus (dialogue, impression, menu) met la page native en pause.
    const verifier = () => setPause(!!document.querySelector(".voile, .voile-transparent, .impression, .menu-contexte, .flottant.menu"));
    const o = new MutationObserver(verifier);
    o.observe(document.body, { childList: true, subtree: true });
    verifier();
    return () => o.disconnect();
  }, [s.ouvert]);
  const visible = s.ouvert && !!s.url && !pause;
  /** Page web (et non document du coffre) : citer, garder, épingler, ouvrir ailleurs n'ont de sens que là. */
  const pageWeb = /^https?:/i.test(s.url);
  useEffect(() => { if (cree.current) void invoke("sources_visible", { visible }).catch(() => {}); }, [visible]);

  // Messages de la vue native.
  useEffect(() => {
    const ecoutes = [
      listen<{ url: string; titre: string; chargement: boolean }>("grio://sources-etat", (e) => {
        const m: { url?: string; titre?: string; chargement: boolean } = { chargement: e.payload.chargement };
        if (e.payload.url) m.url = e.payload.url;
        if (e.payload.titre) m.titre = e.payload.titre;
        majSources(m);
      }),
      listen("grio://sources-capture", (e) => {
        const x = extraitValide(e.payload);
        if (x) setExtrait(x); else annoncer("Sélectionne d'abord un passage dans la page, puis « Citer ».");
      }),
      listen<{ url: string; titre: string; site: string; auteur: string; date: string; blocs: BlocPage[] }>("grio://sources-page", (e) => {
        const p = e.payload;
        if (!p.blocs?.length) { annoncer("Rien de lisible sur cette page : essaie « Citer la sélection »."); return; }
        const maintenant = new Date().toISOString();
        const { titre, markdown, tronquee } = pageEnMarkdown({ ...p, ...(p.site ? { site: p.site } : {}), ...(p.auteur ? { auteur: p.auteur } : {}), ...(p.date ? { date: p.date } : {}) }, maintenant);
        const id = nouvelId();
        const cours = noteRef.current?.espaceId;
        // Contenu d'un tiers : privé par défaut (jamais transmis à l'IA), adresse d'origine gardée.
        envoyer({ type: "creer_note", note: { id, titre, texte: markdown, modifieLe: maintenant, creeLe: maintenant, privee: true, sourceWeb: p.url, ...(cours ? { espaceId: cours } : {}) } });
        const ou = cours ? `dans « ${etatRef.current.espaces.find((x) => x.id === cours)?.nom ?? "ce cours"} »` : "dans « À ranger »";
        annoncer(`Page gardée ${ou}, privée${tronquee ? " (début seulement, page très longue)" : ""}.`, { libelle: "Ouvrir", faire: () => {
          history.pushState({ route: { nom: "note", id } }, "");
          window.dispatchEvent(new PopStateEvent("popstate", { state: { route: { nom: "note", id } } }));
        } });
      }),
      listen<{ domaine: string; url: string }>("grio://sources-pause", (e) => setPauseSite(e.payload)),
      listen<string>("grio://sources-raccourci", (e) => {
        if (e.payload === "capturer") capturer();
        else if (e.payload === "fermer") fermer();
        else window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true }));
      }),
      listen<string>("grio://sources-fenetre", (e) => setProposition({ genre: "fenetre", url: e.payload })),
      listen<string>("grio://sources-telechargement", (e) => setProposition({ genre: "telechargement", url: e.payload })),
    ];
    return () => { for (const p of ecoutes) void p.then((f) => f()); };
  }, []);

  // Ctrl Maj C depuis Grio aussi.
  useEffect(() => {
    if (!s.ouvert) return;
    const t = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "c") { e.preventDefault(); capturer(); }
    };
    window.addEventListener("keydown", t);
    return () => window.removeEventListener("keydown", t);
  }, [s.ouvert, s.url]);

  if (!s.ouvert) return null;

  function capturer() {
    if (!cree.current || !lireSources().url) { annoncer("Ouvre d'abord une page dans Sources."); return; }
    void invoke("sources_capturer").catch(erreur);
  }
  function fermer() {
    void invoke("sources_fermer").catch(() => {});
    cree.current = false;
    majSources({ ouvert: false, url: "", titre: "" });
    setOnglets([{ id: 1, url: "", titre: "" }]); setActif(1); setAgrandi(false);
  }
  const aller = (q: string, m?: Moteur) => {
    const r = resoudre(q, m);
    if (!r) return;
    if ("moteurAChoisir" in r) { setMoteur(true); return; }
    setMoteur(false);
    ouvrirSources(r.url);
  };

  const epingle = (etat.sites ?? []).find((x) => sansAncre(x.url) === sansAncre(s.url));
  const basculerEpingle = () => {
    if (epingle) { envoyer({ type: "retirer_site", id: epingle.id }); return; }
    envoyer({ type: "epingler_site", site: { id: nouvelId(), titre: (s.titre || new URL(s.url).hostname).slice(0, 300), url: sansAncre(s.url), ...(note?.espaceId ? { espaceId: note.espaceId } : {}) } });
    annoncer("Site épinglé : il apparaît dans Ctrl K.");
  };

  const sourcesNote = note ? sourcesDeNote(note.texte) : [];
  const sites = [...(etat.sites ?? [])].sort((a, b) => Number(b.espaceId === note?.espaceId) - Number(a.espaceId === note?.espaceId));

  return (
    <aside className="panneau-sources" aria-label="Sources">
      <div className="poignee-sources" role="separator" aria-orientation="vertical" aria-label="Largeur de Sources"
        onPointerDown={(e) => {
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
          const bouger = (m: PointerEvent) => setLargeur(Math.min(0.6, Math.max(320 / window.innerWidth, 1 - m.clientX / window.innerWidth)));
          const fin = () => { window.removeEventListener("pointermove", bouger); localStorage.setItem(CLE_LARGEUR, String(largeurRef.current)); };
          window.addEventListener("pointermove", bouger);
          window.addEventListener("pointerup", fin, { once: true });
        }} />
      <div className="barre-sources" role="toolbar" aria-label="Navigation">
        <button className="btn icone discret" title="Retour" disabled={!s.url} onClick={() => void invoke("sources_naviguer", { action: "retour" })}><ArrowLeft className="ico" /></button>
        <button className="btn icone discret" title="Avant" disabled={!s.url} onClick={() => void invoke("sources_naviguer", { action: "avant" })}><ArrowRight className="ico" /></button>
        <button className="btn icone discret" title="Recharger" disabled={!s.url} onClick={() => void invoke("sources_naviguer", { action: "recharger" })}><RotateCw className={`ico${s.chargement ? " tourne" : ""}`} /></button>
        <form className="adresse" onSubmit={(e) => { e.preventDefault(); aller(adresse); }}>
          <input value={adresse} onChange={(e) => setAdresse(e.target.value)} onFocus={(e) => e.target.select()}
            placeholder="Adresse, wiki …, def …, ou recherche" aria-label="Adresse ou recherche" spellCheck={false} />
        </form>
        <button className="btn icone discret" title={epingle ? "Désépingler" : "Épingler (proposé dans Ctrl K)"} aria-pressed={!!epingle} disabled={!pageWeb} onClick={basculerEpingle}><Star className="ico" /></button>
        <button className="btn icone discret" title="Ouvrir dans le navigateur" disabled={!pageWeb} onClick={() => void invoke("sources_navigateur", { url: null }).catch(erreur)}><ExternalLink className="ico" /></button>
        <button className="btn icone discret" title={agrandi ? "Réduire : la note reprend sa place" : "Agrandir : le site au centre, la note en bas"} aria-pressed={agrandi} onClick={() => setAgrandi(!agrandi)}>{agrandi ? <Minimize2 className="ico" /> : <Maximize2 className="ico" />}</button>
        <button className="btn icone discret" title="Fermer Sources (Ctrl W dans la page)" onClick={fermer}><X className="ico" /></button>
      </div>
      <div className="onglets-sources" role="tablist" aria-label="Onglets">
        {onglets.map((o) => (
          <span key={o.id} className="onglet-source" role="tab" aria-selected={o.id === actif}>
            <button className="nom-onglet" onClick={() => choisirOnglet(o.id)} title={o.document ? `${o.document.nom} (document de la note)` : o.url || "Nouvel onglet"}>{o.document && <FileText className="ico" />}{o.titre || (o.url ? new URL(o.url).hostname : "Nouvel onglet")}</button>
            <button className="fermer-onglet" aria-label="Fermer l'onglet" onClick={() => fermerOnglet(o.id)}><X className="ico" /></button>
          </span>
        ))}
        {onglets.length < 8 && <button className="btn icone discret" aria-label="Nouvel onglet" title="Nouvel onglet" onClick={() => nouvelOnglet()}><Plus className="ico" /></button>}
      </div>
      <div className="barre-sources secondaire">
        <button className="btn principal petit" disabled={!pageWeb} onClick={capturer} title="Sélectionne un passage dans la page, puis Citer (Ctrl Maj C)">
          <Quote className="ico" />Citer la sélection
        </button>
        <button className="btn petit" disabled={!pageWeb} onClick={() => void invoke("sources_garder").catch(erreur)} title="Garder une copie lisible de la page dans le coffre, pour la lire hors ligne">
          <BookmarkPlus className="ico" />Garder la page
        </button>
        <span className="t3 titre-page">{s.titre}</span>
      </div>
      {proposition && (
        <div className="bandeau-sources" role="status">
          <span>{proposition.genre === "fenetre" ? "Ce lien veut s'ouvrir dans une nouvelle fenêtre." : "Grio ne télécharge pas depuis Sources."}</span>
          {proposition.genre === "fenetre" && <button className="btn petit" onClick={() => { nouvelOnglet(proposition.url); setProposition(null); }}>Nouvel onglet</button>}
          {proposition.genre === "fenetre" && <button className="btn petit discret" onClick={() => { ouvrirSources(proposition.url); setProposition(null); }}>Ouvrir ici</button>}
          <button className="btn petit" onClick={() => { void invoke("sources_navigateur", { url: proposition.url }).catch(erreur); setProposition(null); }}>Avec le navigateur</button>
          <button className="btn icone discret" title="Fermer" onClick={() => setProposition(null)}><X className="ico" /></button>
        </div>
      )}
      {siteEnPause && (() => {
        const f = etat.focus;
        const fin = f ? new Date(Date.parse(f.debut) + f.minutes * 60000).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }).replace(":", " h ") : "";
        return (
          <div className="bandeau-sources pause-site" role="status">
            <span><strong>{siteEnPause.domaine}</strong> est en pause{fin ? ` jusqu'à ${fin}` : ""}, le temps de ton focus.</span>
            <button className="btn petit" onClick={() => {
              envoyer({ type: "parquer", idee: { id: nouvelId(), texte: siteEnPause.url, creeLe: new Date().toISOString(), ...(f ? { pendant: f.titre } : {}) } });
              annoncer("Mis de côté : tu le retrouveras à la fin du focus.");
              setPauseSite(null);
            }}>Mettre de côté</button>
            <button className="btn petit discret" onClick={() => {
              void invoke("sources_exception", { domaine: siteEnPause.domaine }).then(() => invoke("sources_aller", { url: siteEnPause.url })).catch(erreur);
              setPauseSite(null);
            }}>Ouvrir quand même (5 min)</button>
          </div>
        );
      })()}
      <div className="vue-web" ref={zone}>
        {!s.url && (
          <div className="accueil-sources">
            {moteur ? <ChoixMoteur choisi={(m) => aller(adresse, m)} /> : <>
              <Globe className="ico grand" aria-hidden="true" />
              <p className="t2">Tape une adresse, une recherche, ou un mot-clé : <span className="kbd">wiki</span> <span className="kbd">def</span> <span className="kbd">conj</span> <span className="kbd">trad</span>.</p>
            </>}
            {sourcesNote.length > 0 && <Liste titre="Sources de cette note" items={sourcesNote} />}
            {sites.length > 0 && <Liste titre="Sites épinglés" items={sites} />}
          </div>
        )}
        {s.url && pause && <div className="pause-sources"><p className="t2">{s.titre || new URL(s.url).hostname}</p><p className="t3">Page en pause pendant ce dialogue.</p></div>}
      </div>
      {extrait && (
        <DialogueCitation extrait={extrait} peutInserer={!!note}
          inserer={(md) => { window.dispatchEvent(new CustomEvent("grio:inserer-markdown", { detail: md })); setExtrait(null); annoncer("Citation ajoutée à la note."); }}
          fermer={() => setExtrait(null)} />
      )}
    </aside>
  );
}

const largeurRef = { current: 0.33 };

function Liste({ titre, items }: { titre: string; items: Array<{ titre: string; url: string }> }) {
  return (
    <section className="liste-sources">
      <span className="etiquette">{titre}</span>
      {items.slice(0, 12).map((x) => (
        <button key={x.url} className="ligne-source" onClick={() => ouvrirSources(x.url)}>
          <span className="titre">{x.titre}</span><span className="t3">{new URL(x.url).hostname}</span>
        </button>
      ))}
    </section>
  );
}
