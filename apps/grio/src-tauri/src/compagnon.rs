//! Compagnon (J45, ADR 0042) — ordinateur seulement.
//!
//! Petite fenêtre toujours au-dessus, qui montre le prochain pas, le minuteur de focus et une capture.
//! - Elle ne lit pas le coffre : la fenêtre principale lui envoie une vue réduite.
//! - Elle ne peut que : capturer (commande de J19), envoyer une action fermée, se replier, être déplacée.
//! - Position mémorisée dans un petit fichier, à côté du coffre (pas de donnée de l'élève).

use std::sync::Mutex;
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, Runtime, WebviewUrl, WebviewWindowBuilder};

const ETIQUETTE: &str = "compagnon";
const FICHIER_POSITION: &str = "compagnon.json";
const DEPLIE: (f64, f64) = (340.0, 178.0);
const REPLIE: (f64, f64) = (72.0, 72.0);

static POSITION: Mutex<Option<(i32, i32)>> = Mutex::new(None);

#[derive(serde::Serialize, serde::Deserialize)]
struct Position { x: i32, y: i32 }

fn lire_position<R: Runtime>(app: &AppHandle<R>) -> Option<(i32, i32)> {
    let chemin = app.path().app_config_dir().ok()?.join(FICHIER_POSITION);
    let brut = std::fs::read_to_string(chemin).ok()?;
    if brut.len() > 200 { return None; }
    let p: Position = serde_json::from_str(&brut).ok()?;
    Some((p.x, p.y))
}

/// Écrit la dernière position connue (appelée quand le compagnon se ferme).
pub fn garder_position<R: Runtime>(app: &AppHandle<R>) {
    let Some((x, y)) = POSITION.lock().ok().and_then(|p| *p) else { return };
    if let Ok(dossier) = app.path().app_config_dir() {
        let _ = std::fs::create_dir_all(&dossier);
        if let Ok(json) = serde_json::to_string(&Position { x, y }) { let _ = std::fs::write(dossier.join(FICHIER_POSITION), json); }
    }
}

/// Retenue en mémoire à chaque déplacement ; écrite sur le disque à la fermeture.
pub fn deplace(x: i32, y: i32) {
    if let Ok(mut p) = POSITION.lock() { *p = Some((x, y)); }
}

/// Une position est gardée seulement si elle tombe sur un écran branché (sinon : coin haut droit).
fn position_initiale<R: Runtime>(app: &AppHandle<R>) -> Option<PhysicalPosition<i32>> {
    if let Some((x, y)) = lire_position(app) {
        if let Ok(ecrans) = app.available_monitors() {
            let visible = ecrans.iter().any(|e| {
                let (o, t) = (e.position(), e.size());
                x >= o.x - 40 && y >= o.y - 40 && x < o.x + t.width as i32 - 40 && y < o.y + t.height as i32 - 40
            });
            if visible { return Some(PhysicalPosition::new(x, y)); }
        }
    }
    let ecran = app.primary_monitor().ok().flatten()?;
    let (o, t, f) = (ecran.position(), ecran.size(), ecran.scale_factor());
    Some(PhysicalPosition::new(o.x + t.width as i32 - ((DEPLIE.0 + 24.0) * f) as i32, o.y + (72.0 * f) as i32))
}

/// Montrer ou retirer le compagnon (Réglages, ou raccourci depuis la fenêtre principale).
/// Commande asynchrone : sous Windows, créer une fenêtre depuis une commande synchrone bloque WebView2.
#[tauri::command]
pub async fn compagnon_regler<R: Runtime>(app: AppHandle<R>, actif: bool) -> Result<(), String> {
    if !actif {
        garder_position(&app);
        if let Some(f) = app.get_webview_window(ETIQUETTE) { let _ = f.destroy(); }
        return Ok(());
    }
    if let Some(f) = app.get_webview_window(ETIQUETTE) { let _ = f.show(); return Ok(()); }
    let mut b = WebviewWindowBuilder::new(&app, ETIQUETTE, WebviewUrl::App("index.html".into()))
        .title("Compagnon · Grio")
        .inner_size(DEPLIE.0, DEPLIE.1)
        .resizable(false)
        .decorations(false)
        .shadow(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .focused(false)
        .visible(false);
    // Coins arrondis : fenêtre transparente (sur macOS, il faudrait l'API privée : fond plein à la place).
    #[cfg(not(target_os = "macos"))]
    { b = b.transparent(true); }
    let f = b.build().map_err(|_| "Compagnon indisponible.".to_string())?;
    // Position en pixels physiques, appliquée avant d'apparaître (pas de saut à l'écran).
    if let Some(p) = position_initiale(&app) { let _ = f.set_position(p); deplace(p.x, p.y); }
    let _ = f.show();
    Ok(())
}

/// Replier en pastille ou déplier (deux tailles fixes, rien d'autre).
#[tauri::command]
pub fn compagnon_taille<R: Runtime>(app: AppHandle<R>, replie: bool) -> Result<(), String> {
    let f = app.get_webview_window(ETIQUETTE).ok_or("Compagnon fermé.")?;
    let (l, h) = if replie { REPLIE } else { DEPLIE };
    // Le bord droit reste en place : la pastille ne « saute » pas vers la gauche.
    if let (Ok(pos), Ok(taille), Ok(f2)) = (f.outer_position(), f.outer_size(), f.scale_factor()) {
        let droite = pos.x + taille.width as i32;
        let x = droite - (l * f2) as i32;
        let _ = f.set_position(PhysicalPosition::new(x, pos.y));
        deplace(x, pos.y);
    }
    f.set_size(tauri::LogicalSize::new(l, h)).map_err(|_| "Erreur interne.".to_string())
}

/// Action du compagnon : quatre formes seulement, revalidées par la fenêtre principale.
#[tauri::command]
pub fn compagnon_action<R: Runtime>(app: AppHandle<R>, action: String) -> Result<(), String> {
    match action.as_str() {
        "ouvrir" => { crate::capture::ouvrir_principale(&app); Ok(()) }
        "demander" | "focus_demarrer" | "focus_terminer" => {
            app.emit_to("principale", "grio://compagnon-action", serde_json::json!({ "type": action }))
                .map_err(|_| "Erreur interne.".to_string())
        }
        _ => Err("Action inconnue.".into()),
    }
}
