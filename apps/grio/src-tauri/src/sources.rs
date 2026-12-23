//! Sources (J20, ADR 0017) — ordinateur seulement.
//!
//! Une vue web enfant de la fenêtre principale, **sans aucune permission Tauri** (aucune
//! capability ne vise le libellé « sources »). Elle ne parle à Grio que par deux navigations
//! interceptées et annulées ici : `grio-raccourci://…` (Ctrl K, Ctrl Maj C remontés) et
//! `grio-capture://…` (extrait demandé par un clic). Tout ce qui vient de la page est hostile :
//! revalidé, borné, et l'URL citée est relue par Rust, pas fournie par la page.

use std::process::Command;
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::webview::{DownloadEvent, NewWindowResponse, PermissionResponse, WebviewBuilder};
use tauri::{AppHandle, Emitter, LogicalPosition, LogicalSize, Manager, Runtime, Url, WebviewUrl};

const LIBELLE: &str = "sources";
const MAX_EXTRAIT: usize = 1600; // le cœur coupe à 1 500 ; marge pour les espaces nettoyés
const MAX_CHAMP: usize = 300;

/// Jeton à usage unique d'une capture demandée par l'élève (10 s).
static ATTENTE: Mutex<Option<(String, Instant)>> = Mutex::new(None);
/// Seul document du coffre que la vue peut afficher (J50) : adresse exacte, fixée par Rust.
static DOCUMENT_PERMIS: Mutex<Option<Url>> = Mutex::new(None);
/// Dernière demande de raccourci (anti-rafale).
static DERNIER_RACCOURCI: Mutex<Option<Instant>> = Mutex::new(None);

/// Sites en pause pendant un focus (J33, ADR 0030) : en mémoire seulement, jamais écrit sur disque.
struct Pause { domaines: Vec<String>, jusqua: Option<Instant>, exceptions: Vec<(String, Instant)> }
static PAUSE: Mutex<Pause> = Mutex::new(Pause { domaines: Vec::new(), jusqua: None, exceptions: Vec::new() });

/// Hôte normalisé (minuscules et punycode par le parseur d'URL), sans « www. » ni point final.
fn hote_normalise(url: &Url) -> Option<String> {
    let h = url.host_str()?.trim_end_matches('.').to_ascii_lowercase();
    Some(h.strip_prefix("www.").map(str::to_string).unwrap_or(h))
}

/// Domaine en pause qui couvre cette adresse (sous-domaines inclus), si un focus est en cours.
fn domaine_en_pause(url: &Url) -> Option<String> {
    if !matches!(url.scheme(), "http" | "https") { return None; }
    let hote = hote_normalise(url)?;
    let mut p = PAUSE.lock().unwrap_or_else(|e| e.into_inner());
    if p.jusqua.map(|t| Instant::now() >= t).unwrap_or(true) { p.domaines.clear(); p.exceptions.clear(); p.jusqua = None; return None; }
    let maintenant = Instant::now();
    p.exceptions.retain(|(_, t)| *t > maintenant);
    let d = p.domaines.iter().find(|d| hote == **d || hote.ends_with(&format!(".{d}")))?.clone();
    if p.exceptions.iter().any(|(e, _)| *e == d) { return None; }
    Some(d)
}

fn domaine_valide(d: &str) -> bool {
    d.len() <= 253 && d.contains('.') && !d.starts_with('.') && !d.ends_with('.')
        && d.split('.').all(|l| !l.is_empty() && l.len() <= 63 && !l.starts_with('-') && !l.ends_with('-') && l.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-'))
}

fn signaler_pause<R: Runtime>(app: &AppHandle<R>, domaine: String, url: &Url) {
    let _ = app.emit_to("principale", "grio://sources-pause", serde_json::json!({ "domaine": domaine, "url": url.as_str() }));
}

const SCRIPT_INIT: &str = r#"(() => {
  if (window.top !== window) return;
  addEventListener("keydown", (e) => {
    const k = (e.key || "").toLowerCase(), mod = e.ctrlKey || e.metaKey;
    let t = null;
    if (mod && !e.shiftKey && !e.altKey && k === "k") t = "lanceur";
    else if (mod && e.shiftKey && !e.altKey && k === "c") t = "capturer";
    else if (mod && !e.shiftKey && !e.altKey && k === "w") t = "fermer";
    if (!t) return;
    e.preventDefault(); e.stopPropagation();
    try { location.href = "grio-raccourci://r/" + t; } catch (_) {}
  }, true);
})();"#;

fn script_capture(jeton: &str) -> String {
    format!(r#"(() => {{
  const s = String(getSelection() || "").slice(0, {MAX_EXTRAIT});
  const m = (q) => {{ const el = document.querySelector(q); return (el && el.getAttribute("content")) || ""; }};
  let auteur = m('meta[name="author"]') || m('meta[property="article:author"]');
  let date = m('meta[property="article:published_time"]') || m('meta[name="date"]') || m('meta[name="dc.date"]') || m('meta[name="DC.date"]');
  let titre = m('meta[property="og:title"]') || document.title || "";
  const site = m('meta[property="og:site_name"]');
  try {{
    for (const el of document.querySelectorAll('script[type="application/ld+json"]')) {{
      let j = JSON.parse(el.textContent || "null"); if (Array.isArray(j)) j = j[0]; if (!j) continue;
      if (!auteur && j.author) {{ const a = Array.isArray(j.author) ? j.author[0] : j.author; auteur = (a && (a.name || (typeof a === "string" ? a : ""))) || ""; }}
      if (!date && j.datePublished) date = String(j.datePublished);
      if (!titre && j.headline) titre = String(j.headline);
    }}
  }} catch (_) {{}}
  const d = JSON.stringify({{ jeton: "{jeton}", texte: s, titre: String(titre).slice(0, 300), auteur: String(auteur).slice(0, 300), date: String(date).slice(0, 40), site: String(site).slice(0, 300) }});
  location.href = "grio-capture://c/?d=" + encodeURIComponent(d);
}})();"#)
}

/// Lecture de la page (J32, ADR 0029) : blocs lisibles, sans image ni lien actif. Rust revalide tout.
fn script_lecture(jeton: &str) -> String {
    format!(r#"(() => {{
  const m = (q) => {{ const el = document.querySelector(q); return (el && el.getAttribute("content")) || ""; }};
  const racine = document.querySelector("article") || document.querySelector("main,[role=main]") || (() => {{
    let mieux = document.body, max = 0;
    for (const el of document.querySelectorAll("div,section")) {{ const n = el.querySelectorAll(":scope > p").length; if (n > max) {{ max = n; mieux = el; }} }}
    return mieux;
  }})();
  const exclus = "nav,header,footer,aside,form,script,style,noscript,iframe,svg,button,[role=navigation],[aria-hidden=true],.ad,.ads,.pub,.cookie,.newsletter,.share,.comments";
  const types = {{ H1: "h1", H2: "h2", H3: "h3", H4: "h3", P: "p", BLOCKQUOTE: "q", PRE: "code" }};
  const blocs = []; let total = 0;
  const vu = new Set();
  for (const el of racine.querySelectorAll("h1,h2,h3,h4,p,li,blockquote,pre")) {{
    if (blocs.length >= 2000 || total > 100000) break;
    if (el.closest(exclus)) continue;
    let anc = el.parentElement, dedans = false;
    while (anc && anc !== racine) {{ if (vu.has(anc)) {{ dedans = true; break; }} anc = anc.parentElement; }}
    if (dedans) continue;
    vu.add(el);
    const t = el.tagName === "LI" ? (el.parentElement && el.parentElement.tagName === "OL" ? "ol" : "li") : types[el.tagName];
    const x = (el.tagName === "PRE" ? el.innerText : el.innerText.replace(/\s+/g, " ")).trim().slice(0, 4000);
    if (!t || x.length < 2) continue;
    blocs.push({{ t, x }}); total += x.length;
  }}
  const d = JSON.stringify({{ jeton: "{jeton}", titre: String(m('meta[property="og:title"]') || document.title || "").slice(0, 300),
    site: String(m('meta[property="og:site_name"]')).slice(0, 300), auteur: String(m('meta[name="author"]')).slice(0, 300),
    date: String(m('meta[property="article:published_time"]') || m('meta[name="date"]')).slice(0, 40), blocs }});
  location.href = "grio-page://p/?d=" + encodeURIComponent(d);
}})();"#)
}

#[derive(serde::Serialize, Clone)]
pub struct BlocPage { t: String, x: String }

#[derive(serde::Serialize, Clone)]
pub struct PageLue { url: String, titre: String, site: String, auteur: String, date: String, blocs: Vec<BlocPage> }

const TYPES_BLOC: [&str; 8] = ["h1", "h2", "h3", "p", "li", "ol", "q", "code"];

/// Revalide les blocs envoyés par la page (hostile) : types connus, bornes, total ≤ 110 000 caractères.
fn blocs_valides(v: Option<&serde_json::Value>) -> Vec<BlocPage> {
    let mut res = Vec::new();
    let mut total = 0usize;
    for b in v.and_then(|x| x.as_array()).map(|a| a.as_slice()).unwrap_or(&[]).iter().take(2000) {
        let t = b.get("t").and_then(|x| x.as_str()).unwrap_or("");
        if !TYPES_BLOC.contains(&t) { continue; }
        let x = borne(b.get("x"), 4000);
        if x.is_empty() { continue; }
        total += x.chars().count();
        if total > 110_000 { break; }
        res.push(BlocPage { t: t.to_string(), x });
    }
    res
}

fn recevoir_page<R: Runtime>(app: &AppHandle<R>, url: &Url) {
    let Some(d) = url.query_pairs().find(|(k, _)| k == "d").map(|(_, v)| v.into_owned()) else { return };
    if d.len() > 1024 * 1024 { return; }
    let Ok(v) = serde_json::from_str::<serde_json::Value>(&d) else { return };
    let attendu = ATTENTE.lock().unwrap_or_else(|e| e.into_inner()).take();
    let Some((jeton, quand)) = attendu else { return };
    if quand.elapsed() > Duration::from_secs(10) || v.get("jeton").and_then(|j| j.as_str()) != Some(jeton.as_str()) { return; }
    let Some(vue) = app.get_webview(LIBELLE) else { return };
    let Ok(page) = vue.url() else { return };
    if web(page.as_str()).is_err() { return; }
    let p = PageLue {
        url: page.to_string(),
        titre: borne(v.get("titre"), MAX_CHAMP),
        site: borne(v.get("site"), 120),
        auteur: borne(v.get("auteur"), 120),
        date: borne(v.get("date"), 40),
        blocs: blocs_valides(v.get("blocs")),
    };
    let _ = app.emit_to("principale", "grio://sources-page", p);
}

#[derive(serde::Serialize, Clone)]
pub struct Extrait { texte: String, url: String, titre: String, auteur: String, date: String, site: String }

#[derive(serde::Serialize, Clone)]
struct EtatPage { url: String, titre: String, chargement: bool }

fn web(url: &str) -> Result<Url, String> {
    let u = Url::parse(url).map_err(|_| "Adresse non valable.".to_string())?;
    if !matches!(u.scheme(), "http" | "https") || !u.username().is_empty() || u.password().is_some() || u.host_str().is_none() {
        return Err("Seules les adresses web (http, https) s'ouvrent dans Sources.".into());
    }
    Ok(u)
}

fn borne(v: Option<&serde_json::Value>, n: usize) -> String {
    let s = v.and_then(|x| x.as_str()).unwrap_or("");
    s.chars().filter(|c| !c.is_control() || *c == '\n').take(n).collect::<String>().trim().to_string()
}

fn nouveau_jeton() -> String {
    use std::hash::{BuildHasher, Hasher};
    let mut h = std::collections::hash_map::RandomState::new().build_hasher();
    h.write_u128(std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_nanos()).unwrap_or(0));
    format!("{:016x}", h.finish())
}

/// Navigation demandée par la page (ou par l'élève dans la page).
fn naviguer<R: Runtime>(app: &AppHandle<R>, url: &Url) -> bool {
    match url.scheme() {
        "http" | "https" => match domaine_en_pause(url) {
            // Redirections comprises : chaque navigation repasse ici.
            Some(d) => { signaler_pause(app, d, url); false }
            None => true,
        },
        "grio-raccourci" => {
            let mut d = DERNIER_RACCOURCI.lock().unwrap_or_else(|e| e.into_inner());
            if d.map(|t| t.elapsed() > Duration::from_millis(300)).unwrap_or(true) {
                *d = Some(Instant::now());
                let t = url.path().trim_matches('/');
                if ["lanceur", "capturer", "fermer"].contains(&t) {
                    let _ = app.emit_to("principale", "grio://sources-raccourci", t.to_string());
                }
            }
            false
        }
        "grio-capture" => {
            recevoir_capture(app, url);
            false
        }
        "grio-page" => {
            recevoir_page(app, url);
            false
        }
        // Un document du coffre ouvert par l'élève (visionneuse PDF du système) ; aucun autre fichier.
        "file" => DOCUMENT_PERMIS.lock().unwrap_or_else(|e| e.into_inner()).as_ref().map(|p| p.path().eq_ignore_ascii_case(url.path())).unwrap_or(false),
        _ => false, // javascript:, mailto:, intent:… : refusés
    }
}

fn recevoir_capture<R: Runtime>(app: &AppHandle<R>, url: &Url) {
    let Some(d) = url.query_pairs().find(|(k, _)| k == "d").map(|(_, v)| v.into_owned()) else { return };
    if d.len() > 64 * 1024 { return; }
    let Ok(v) = serde_json::from_str::<serde_json::Value>(&d) else { return };
    // Le jeton n'est qu'un garde-fou d'usage unique : la page peut le lire. Il ne prouve rien.
    let attendu = ATTENTE.lock().unwrap_or_else(|e| e.into_inner()).take();
    let Some((jeton, quand)) = attendu else { return };
    if quand.elapsed() > Duration::from_secs(10) || v.get("jeton").and_then(|j| j.as_str()) != Some(jeton.as_str()) { return; }
    // L'URL citée est celle que la vue affiche, lue par Rust.
    let Some(vue) = app.get_webview(LIBELLE) else { return };
    let Ok(page) = vue.url() else { return };
    if web(page.as_str()).is_err() { return; }
    let e = Extrait {
        texte: borne(v.get("texte"), MAX_EXTRAIT),
        url: page.to_string(),
        titre: borne(v.get("titre"), MAX_CHAMP),
        auteur: borne(v.get("auteur"), 120),
        date: borne(v.get("date"), 40),
        site: borne(v.get("site"), 120),
    };
    let _ = app.emit_to("principale", "grio://sources-capture", e);
}

fn signaler<R: Runtime>(app: &AppHandle<R>, chargement: bool, titre: Option<String>) {
    if let Some(v) = app.get_webview(LIBELLE) {
        let url = v.url().map(|u| u.to_string()).unwrap_or_default();
        let _ = app.emit_to("principale", "grio://sources-etat", EtatPage { url, titre: titre.unwrap_or_default(), chargement });
    }
}

/// Ouvre (ou réutilise) la vue Sources à l'emplacement donné (pixels CSS de la fenêtre).
#[tauri::command]
pub async fn sources_ouvrir<R: Runtime>(app: AppHandle<R>, url: String, x: f64, y: f64, largeur: f64, hauteur: f64) -> Result<(), String> {
    ouvrir_vue(app, web(&url)?, x, y, largeur, hauteur)
}

/// Affiche un document du coffre dans Sources (PDF : visionneuse intégrée de la vue web).
#[tauri::command]
pub async fn sources_ouvrir_document<R: Runtime>(app: AppHandle<R>, id: String, extension: String, x: f64, y: f64, largeur: f64, hauteur: f64) -> Result<(), String> {
    let cible = crate::documents::url_document(&app, &id, &extension)?;
    *DOCUMENT_PERMIS.lock().unwrap_or_else(|e| e.into_inner()) = Some(cible.clone());
    ouvrir_vue(app, cible, x, y, largeur, hauteur)
}

fn ouvrir_vue<R: Runtime>(app: AppHandle<R>, cible: Url, x: f64, y: f64, largeur: f64, hauteur: f64) -> Result<(), String> {
    if let Some(v) = app.get_webview(LIBELLE) {
        v.navigate(cible).map_err(|e| e.to_string())?;
        return placer(&app, x, y, largeur, hauteur);
    }
    let fenetre = app.get_window("principale").ok_or("Fenêtre introuvable.")?;
    let profil = app.path().app_local_data_dir().map_err(|e| e.to_string())?.join("sources-profil");
    let (a1, a2, a3, a4, a5) = (app.clone(), app.clone(), app.clone(), app.clone(), app.clone());
    let constructeur = WebviewBuilder::new(LIBELLE, WebviewUrl::External(cible))
        .data_directory(profil)
        .initialization_script(SCRIPT_INIT)
        .on_navigation(move |u| naviguer(&a1, u))
        .on_new_window(move |u, _| {
            if let Some(d) = domaine_en_pause(&u) { signaler_pause(&a2, d, &u); }
            else if web(u.as_str()).is_ok() { let _ = a2.emit_to("principale", "grio://sources-fenetre", u.to_string()); }
            NewWindowResponse::Deny
        })
        .on_download(move |_, ev| {
            if let DownloadEvent::Requested { url, .. } = ev {
                if web(url.as_str()).is_ok() { let _ = a3.emit_to("principale", "grio://sources-telechargement", url.to_string()); }
            }
            false
        })
        .on_permission_request(|_, _| PermissionResponse::Deny)
        .on_page_load(move |_, p| signaler(&a4, matches!(p.event(), tauri::webview::PageLoadEvent::Started), None))
        .on_document_title_changed(move |_, t| signaler(&a5, false, Some(t.chars().take(MAX_CHAMP).collect())));
    fenetre
        .add_child(constructeur, LogicalPosition::new(x, y), LogicalSize::new(largeur.max(1.0), hauteur.max(1.0)))
        .map_err(|e| format!("La vue Sources n'a pas pu s'ouvrir : {e}"))?;
    Ok(())
}

fn placer<R: Runtime>(app: &AppHandle<R>, x: f64, y: f64, largeur: f64, hauteur: f64) -> Result<(), String> {
    let v = app.get_webview(LIBELLE).ok_or("Sources fermé.")?;
    v.set_position(LogicalPosition::new(x, y)).map_err(|e| e.to_string())?;
    v.set_size(LogicalSize::new(largeur.max(1.0), hauteur.max(1.0))).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn sources_placer<R: Runtime>(app: AppHandle<R>, x: f64, y: f64, largeur: f64, hauteur: f64) -> Result<(), String> {
    placer(&app, x, y, largeur, hauteur)
}

#[tauri::command]
pub fn sources_visible<R: Runtime>(app: AppHandle<R>, visible: bool) -> Result<(), String> {
    let Some(v) = app.get_webview(LIBELLE) else { return Ok(()) };
    if visible { v.show() } else { v.hide() }.map_err(|e| e.to_string())
}

#[tauri::command]
pub fn sources_aller<R: Runtime>(app: AppHandle<R>, url: String) -> Result<(), String> {
    let v = app.get_webview(LIBELLE).ok_or("Sources fermé.")?;
    v.navigate(web(&url)?).map_err(|e| e.to_string())
}

/// « retour », « avant » ou « recharger » : scripts fixes, aucun texte venant de l'interface.
#[tauri::command]
pub fn sources_naviguer<R: Runtime>(app: AppHandle<R>, action: String) -> Result<(), String> {
    let v = app.get_webview(LIBELLE).ok_or("Sources fermé.")?;
    match action.as_str() {
        "retour" => v.eval("history.back()"),
        "avant" => v.eval("history.forward()"),
        "recharger" => v.reload(),
        _ => return Err("Action inconnue.".into()),
    }.map_err(|e| e.to_string())
}

/// L'élève a cliqué « Capturer » : jeton à usage unique, puis lecture de la sélection.
#[tauri::command]
pub fn sources_capturer<R: Runtime>(app: AppHandle<R>) -> Result<(), String> {
    let v = app.get_webview(LIBELLE).ok_or("Sources fermé.")?;
    let jeton = nouveau_jeton();
    *ATTENTE.lock().unwrap_or_else(|e| e.into_inner()) = Some((jeton.clone(), Instant::now()));
    v.eval(script_capture(&jeton)).map_err(|e| e.to_string())
}

/// L'élève a cliqué « Garder la page » : jeton à usage unique, puis lecture des blocs lisibles.
#[tauri::command]
pub fn sources_garder<R: Runtime>(app: AppHandle<R>) -> Result<(), String> {
    let v = app.get_webview(LIBELLE).ok_or("Sources fermé.")?;
    let jeton = nouveau_jeton();
    *ATTENTE.lock().unwrap_or_else(|e| e.into_inner()) = Some((jeton.clone(), Instant::now()));
    v.eval(script_lecture(&jeton)).map_err(|e| e.to_string())
}

/// Début (minutes > 0) ou fin (0) d'un focus : la liste est revalidée ici, la fin lève tout.
#[tauri::command]
pub fn sources_pause(domaines: Vec<String>, minutes: u32) -> Result<(), String> {
    let mut p = PAUSE.lock().unwrap_or_else(|e| e.into_inner());
    p.exceptions.clear();
    if minutes == 0 || domaines.is_empty() { p.domaines.clear(); p.jusqua = None; return Ok(()); }
    p.domaines = domaines.into_iter().map(|d| d.trim().to_ascii_lowercase()).filter(|d| domaine_valide(d)).take(50).collect();
    p.jusqua = Some(Instant::now() + Duration::from_secs(u64::from(minutes.min(240)) * 60));
    Ok(())
}

/// « Ouvrir quand même » : 5 minutes pour ce domaine, en mémoire.
#[tauri::command]
pub fn sources_exception(domaine: String) -> Result<(), String> {
    let mut p = PAUSE.lock().unwrap_or_else(|e| e.into_inner());
    if !p.domaines.contains(&domaine) { return Err("Ce site n'est pas en pause.".into()); }
    p.exceptions.retain(|(d, _)| *d != domaine);
    p.exceptions.push((domaine, Instant::now() + Duration::from_secs(5 * 60)));
    Ok(())
}

#[tauri::command]
pub fn sources_fermer<R: Runtime>(app: AppHandle<R>) -> Result<(), String> {
    if let Some(v) = app.get_webview(LIBELLE) { v.close().map_err(|e| e.to_string())?; }
    Ok(())
}

/// Ouvre une adresse web dans le navigateur du système (page actuelle si `url` est absente).
#[tauri::command]
pub fn sources_navigateur<R: Runtime>(app: AppHandle<R>, url: Option<String>) -> Result<(), String> {
    let u = match url {
        Some(u) => web(&u)?,
        None => web(app.get_webview(LIBELLE).ok_or("Sources fermé.")?.url().map_err(|e| e.to_string())?.as_str())?,
    };
    let s = u.to_string();
    // explorer.exe ouvrait parfois l'Explorateur de fichiers (adresse avec « ? » ou « & ») : le gestionnaire
    // d'URL de Windows ouvre toujours le navigateur par défaut, sans passer par un shell.
    #[cfg(target_os = "windows")] let mut c = { let mut c = Command::new("rundll32.exe"); c.arg("url.dll,FileProtocolHandler").arg(&s); c };
    #[cfg(target_os = "macos")] let mut c = { let mut c = Command::new("open"); c.arg(&s); c };
    #[cfg(all(unix, not(target_os = "macos")))] let mut c = { let mut c = Command::new("xdg-open"); c.arg(&s); c };
    c.spawn().map(|_| ()).map_err(|_| "Le navigateur n'a pas pu s'ouvrir.".to_string())
}

/// Efface cookies, cache et stockage du profil Sources (pas les notes).
#[tauri::command]
pub fn sources_effacer_donnees<R: Runtime>(app: AppHandle<R>) -> Result<(), String> {
    if let Some(v) = app.get_webview(LIBELLE) {
        return v.clear_all_browsing_data().map_err(|e| e.to_string());
    }
    let profil = app.path().app_local_data_dir().map_err(|e| e.to_string())?.join("sources-profil");
    if profil.exists() { std::fs::remove_dir_all(&profil).map_err(|_| "Effacement impossible pour l'instant.".to_string())?; }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn adresses() {
        assert!(web("https://fr.wikipedia.org/wiki/TCP").is_ok());
        for u in ["file:///C:/x", "javascript:alert(1)", "https://a:b@x.fr", "data:text/html,x", "grio-capture://c/"] { assert!(web(u).is_err(), "{u}"); }
    }
    #[test]
    fn blocs_page() {
        let v = serde_json::json!([{ "t": "p", "x": "a\u{0}b" }, { "t": "script", "x": "alert(1)" }, { "t": "h2", "x": 5 }, { "t": "li", "x": "ok" }]);
        let b = blocs_valides(Some(&v));
        assert_eq!(b.len(), 2);
        assert_eq!(b[0].x, "ab");
        assert_eq!(b[1].t, "li");
    }
    #[test]
    fn pause_focus() {
        sources_pause(vec!["youtube.com".into(), "Pas Valide".into(), "x.com".into()], 25).unwrap();
        let u = |s: &str| Url::parse(s).unwrap();
        assert_eq!(domaine_en_pause(&u("https://www.youtube.com/watch")).as_deref(), Some("youtube.com"));
        assert_eq!(domaine_en_pause(&u("https://m.youtube.com/")).as_deref(), Some("youtube.com"));
        assert_eq!(domaine_en_pause(&u("https://youtube.com.exemple.fr/")), None);
        assert_eq!(domaine_en_pause(&u("https://notx.com/")), None);
        sources_exception("youtube.com".into()).unwrap();
        assert_eq!(domaine_en_pause(&u("https://youtube.com/")), None);
        assert_eq!(domaine_en_pause(&u("https://x.com/")).as_deref(), Some("x.com"));
        sources_pause(vec![], 0).unwrap();
        assert_eq!(domaine_en_pause(&u("https://x.com/")), None);
    }
    #[test]
    fn bornes() {
        let v = serde_json::json!({ "t": "a\u{0}b\u{7}c\nd", "n": 3 });
        assert_eq!(borne(v.get("t"), 10), "abc\nd");
        assert_eq!(borne(v.get("n"), 10), "");
        assert_eq!(borne(v.get("t"), 2), "ab");
        assert!(script_capture("abc").contains("jeton: \"abc\""));
    }
}
