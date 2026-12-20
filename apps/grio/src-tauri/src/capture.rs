//! Capture depuis n'importe où (J19, ADR 0016) — ordinateur seulement.
//!
//! - Raccourci global enregistré ici (le front ne reçoit pas le droit d'en enregistrer d'autres).
//! - Fenêtre « capture » créée cachée au lancement : elle n'a accès qu'à deux commandes.
//! - Accusé de réception : le texte est d'abord écrit dans une file sur disque, puis la fenêtre
//!   principale le lit et vide la file. Rien n'est perdu si elle n'est pas prête.
//! - Zone de notification seulement si l'élève l'a choisie.

use std::fs::{self, OpenOptions};
use std::io::Write;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, Manager, Runtime, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

const FICHIER_FILE: &str = "captures-en-attente.jsonl";
const LONGUEUR_MAX: usize = 2000;
const ENTREES_MAX: usize = 500;

pub static ARRIERE_PLAN: AtomicBool = AtomicBool::new(false);
static RACCOURCI: Mutex<Option<String>> = Mutex::new(None);

#[derive(serde::Serialize, serde::Deserialize)]
pub struct Capture { pub texte: String, pub genre: String, pub date: String }

/// Validation commune (la fenêtre principale revalide) : une ligne, 2 000 caractères, genre connu.
pub fn valider(texte: &str, genre: &str) -> Result<String, String> {
    let t = texte.trim();
    if t.is_empty() { return Err("Rien à enregistrer.".into()); }
    if t.chars().count() > LONGUEUR_MAX { return Err("Trop long (2 000 caractères au plus).".into()); }
    if t.contains(['\n', '\r', '\0']) { return Err("Une seule ligne.".into()); }
    if genre != "idee" && genre != "tache" { return Err("Genre inconnu.".into()); }
    Ok(t.to_string())
}

/// Raccourci accepté : 1 à 3 modificateurs (dont Ctrl, Alt, Super ou CmdOrCtrl) + Espace, lettre, chiffre ou F1–F12.
pub fn raccourci_valide(r: &str) -> bool {
    let mut parties: Vec<&str> = r.split('+').collect();
    let Some(touche) = parties.pop() else { return false };
    let n = parties.len();
    parties.sort(); parties.dedup();
    if parties.len() != n || n == 0 || n > 3 { return false; }
    if !parties.iter().all(|m| ["Ctrl", "Alt", "Shift", "Super", "CmdOrCtrl"].contains(m)) { return false; }
    if !parties.iter().any(|m| *m != "Shift") { return false; }
    touche == "Space" || (touche.len() == 1 && touche.chars().all(|c| c.is_ascii_uppercase() || c.is_ascii_digit()))
        || (touche.starts_with('F') && touche[1..].parse::<u8>().map(|n| (1..=12).contains(&n)).unwrap_or(false))
}

/// Fenêtre de capture, créée cachée au lancement pour s'ouvrir instantanément.
pub fn creer_fenetre<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<()> {
    if app.get_webview_window("capture").is_some() { return Ok(()); }
    WebviewWindowBuilder::new(app, "capture", WebviewUrl::App("index.html".into()))
        .title("Capturer · Grio")
        .inner_size(560.0, 124.0)
        .resizable(false)
        .decorations(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .visible(false)
        .center()
        .build()?;
    Ok(())
}

pub fn montrer<R: Runtime>(app: &AppHandle<R>) {
    if creer_fenetre(app).is_err() { return; }
    if let Some(f) = app.get_webview_window("capture") {
        // Centrée sur l'écran où se trouve la souris.
        if let (Ok(p), Ok(taille)) = (app.cursor_position(), f.outer_size()) {
            if let Ok(Some(ecran)) = app.monitor_from_point(p.x, p.y) {
                let (o, t) = (ecran.position(), ecran.size());
                let x = o.x + (t.width as i32 - taille.width as i32) / 2;
                let y = o.y + (t.height as i32) / 3 - taille.height as i32 / 2;
                let _ = f.set_position(tauri::PhysicalPosition::new(x, y));
            }
        }
        let _ = f.show();
        let _ = f.set_focus();
        let _ = f.emit_to("capture", "grio://capture-ouverte", ());
    }
}

/// Enregistre (ou retire) le raccourci global.
#[tauri::command]
pub fn definir_raccourci_capture<R: Runtime>(app: AppHandle<R>, raccourci: Option<String>) -> Result<(), String> {
    let gs = app.global_shortcut();
    let mut actuel = RACCOURCI.lock().map_err(|_| "Erreur interne.".to_string())?;
    if let Some(ancien) = actuel.take() { let _ = gs.unregister(ancien.as_str()); }
    let Some(r) = raccourci else { return Ok(()) };
    if !raccourci_valide(&r) { return Err("Raccourci non valable.".into()); }
    gs.register(r.as_str()).map_err(|_| "Ce raccourci est déjà pris par une autre application. Choisis-en un autre.".to_string())?;
    *actuel = Some(r);
    Ok(())
}

/// Appelée par la fenêtre de capture : écrit dans la file, prévient la fenêtre principale.
#[tauri::command]
pub fn capture_soumettre<R: Runtime>(app: AppHandle<R>, texte: String, genre: String) -> Result<(), String> {
    let texte = valider(&texte, &genre)?;
    let dossier = crate::ia::dossier_coffre(&app)?;
    fs::create_dir_all(&dossier).map_err(|_| "Enregistrement impossible.".to_string())?;
    let chemin = dossier.join(FICHIER_FILE);
    if let Ok(m) = fs::symlink_metadata(&chemin) { if !m.is_file() { return Err("File de capture invalide.".into()); } }
    let ligne = serde_json::to_string(&Capture { texte, genre, date: maintenant() }).map_err(|_| "Erreur interne.".to_string())?;
    let mut f = OpenOptions::new().create(true).append(true).open(&chemin).map_err(|_| "Enregistrement impossible.".to_string())?;
    writeln!(f, "{ligne}").and_then(|_| f.sync_all()).map_err(|_| "Enregistrement impossible.".to_string())?;
    let _ = app.emit_to("principale", "grio://capture", ());
    Ok(())
}

#[tauri::command]
pub fn cacher_capture<R: Runtime>(app: AppHandle<R>) {
    if let Some(f) = app.get_webview_window("capture") { let _ = f.hide(); }
}

/// Lue par la fenêtre principale (au lancement et à chaque capture) : rend la file et la vide.
#[tauri::command]
pub fn captures_en_attente<R: Runtime>(app: AppHandle<R>) -> Result<Vec<Capture>, String> {
    let chemin = crate::ia::dossier_coffre(&app)?.join(FICHIER_FILE);
    let Ok(m) = fs::symlink_metadata(&chemin) else { return Ok(vec![]) };
    if !m.is_file() || m.len() > 4 * 1024 * 1024 { return Err("File de capture invalide.".into()); }
    let brut = fs::read_to_string(&chemin).map_err(|e| e.to_string())?;
    let res: Vec<Capture> = brut.lines().filter_map(|l| serde_json::from_str::<Capture>(l).ok())
        .filter(|c| valider(&c.texte, &c.genre).is_ok()).take(ENTREES_MAX).collect();
    fs::remove_file(&chemin).map_err(|e| e.to_string())?;
    Ok(res)
}

/// « Garder Grio prêt pour capturer » : icône dans la zone de notification, fermer = cacher.
#[tauri::command]
pub fn regler_arriere_plan<R: Runtime>(app: AppHandle<R>, actif: bool) -> Result<(), String> {
    ARRIERE_PLAN.store(actif, Ordering::SeqCst);
    if actif { creer_icone(&app).map_err(|e| e.to_string())?; } else { let _ = app.remove_tray_by_id("grio"); }
    Ok(())
}

/// Fermeture demandée par la fenêtre principale (après la question éventuelle).
#[tauri::command]
pub fn fermer_principale<R: Runtime>(app: AppHandle<R>) {
    if ARRIERE_PLAN.load(Ordering::SeqCst) {
        if let Some(f) = app.get_webview_window("principale") { let _ = f.hide(); }
    } else {
        app.exit(0);
    }
}

fn creer_icone<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<()> {
    use tauri::menu::{Menu, MenuItem};
    use tauri::tray::TrayIconBuilder;
    if app.tray_by_id("grio").is_some() { return Ok(()); }
    let menu = Menu::with_items(app, &[
        &MenuItem::with_id(app, "capturer", "Capturer", true, None::<&str>)?,
        &MenuItem::with_id(app, "ouvrir", "Ouvrir Grio", true, None::<&str>)?,
        &MenuItem::with_id(app, "quitter", "Quitter Grio", true, None::<&str>)?,
    ])?;
    let mut b = TrayIconBuilder::with_id("grio").tooltip("Grio : prêt à capturer").menu(&menu)
        .on_menu_event(|app, ev| match ev.id().as_ref() {
            "capturer" => montrer(app),
            "ouvrir" => ouvrir_principale(app),
            "quitter" => app.exit(0),
            _ => {}
        });
    if let Some(i) = app.default_window_icon() { b = b.icon(i.clone()); }
    b.build(app)?;
    Ok(())
}

pub fn ouvrir_principale<R: Runtime>(app: &AppHandle<R>) {
    if let Some(f) = app.get_webview_window("principale") { let _ = f.show(); let _ = f.unminimize(); let _ = f.set_focus(); }
}

fn maintenant() -> String {
    let s = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0);
    s.to_string()
}

/// Plugin du raccourci global : un appui ouvre la fenêtre de capture.
pub fn plugin_raccourci<R: Runtime>() -> tauri::plugin::TauriPlugin<R> {
    tauri_plugin_global_shortcut::Builder::new()
        .with_handler(|app, _raccourci, ev| { if ev.state() == ShortcutState::Pressed { montrer(app); } })
        .build()
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn validation() {
        assert!(valider("  une idée ", "idee").is_ok());
        assert!(valider("", "idee").is_err());
        assert!(valider("a\nb", "idee").is_err());
        assert!(valider("x", "autre").is_err());
        assert!(valider(&"a".repeat(2001), "tache").is_err());
        for r in ["Alt+Shift+Space", "Ctrl+Shift+Space", "CmdOrCtrl+Shift+G", "Ctrl+Alt+F9"] { assert!(raccourci_valide(r), "{r}"); }
        for r in ["Space", "Shift+A", "Ctrl+Ctrl+A", "Ctrl+Alt+Shift+Super+A", "Ctrl+Enter", ""] { assert!(!raccourci_valide(r), "{r}"); }
    }
}
