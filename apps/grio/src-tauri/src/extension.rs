//! Extension de bureau de l'assistant (J16, ADR 0014).
//!
//! Le fichier `grio.mcpb` est figé à la construction (aucune donnée propre au poste) et
//! embarqué comme ressource. Deux commandes sans argument : aucune entrée du front ne
//! choisit un chemin ni un programme.

use std::path::PathBuf;
use std::process::Command;
use tauri::{path::BaseDirectory, AppHandle, Manager, Runtime};

/// Copie l'extension embarquée vers un chemin fixe du cache de Grio.
fn preparer<R: Runtime>(app: &AppHandle<R>) -> Result<PathBuf, String> {
    let source = app.path().resolve("mcp/grio.mcpb", BaseDirectory::Resource)
        .ok().filter(|p| p.is_file())
        .ok_or("Extension absente de cette installation de Grio.")?;
    let dossier = app.path().app_cache_dir().map_err(|e| e.to_string())?.join("extension");
    std::fs::create_dir_all(&dossier).map_err(|e| e.to_string())?;
    let cible = dossier.join("grio.mcpb");
    std::fs::copy(&source, &cible).map_err(|_| "Impossible de préparer l'extension.".to_string())?;
    if cible.extension().and_then(|e| e.to_str()) != Some("mcpb") { return Err("Extension invalide.".into()); }
    Ok(cible)
}

fn lancer(mut c: Command) -> Result<(), String> {
    c.spawn().map(|_| ()).map_err(|_| "Impossible d'ouvrir l'extension.".to_string())
}

/// Ouvre l'extension avec l'application associée (Claude Desktop affiche sa propre confirmation).
#[tauri::command]
pub async fn installer_extension_ia<R: Runtime>(app: AppHandle<R>) -> Result<(), String> {
    let f = preparer(&app)?;
    #[cfg(target_os = "windows")] { let mut c = Command::new("explorer.exe"); c.arg(&f); lancer(c) }
    #[cfg(target_os = "macos")] { let mut c = Command::new("open"); c.arg(&f); lancer(c) }
    #[cfg(all(unix, not(target_os = "macos"), not(target_os = "android"), not(target_os = "ios")))] { let mut c = Command::new("xdg-open"); c.arg(&f); lancer(c) }
    #[cfg(any(target_os = "android", target_os = "ios"))] { let _ = f; Err("Disponible sur ordinateur seulement.".into()) }
}

/// Montre le fichier dans l'explorateur, pour l'installer à la main.
#[tauri::command]
pub async fn montrer_extension_ia<R: Runtime>(app: AppHandle<R>) -> Result<(), String> {
    let f = preparer(&app)?;
    #[cfg(target_os = "windows")] { let mut c = Command::new("explorer.exe"); c.arg(format!("/select,{}", f.display())); lancer(c) }
    #[cfg(target_os = "macos")] { let mut c = Command::new("open"); c.arg("-R").arg(&f); lancer(c) }
    #[cfg(all(unix, not(target_os = "macos"), not(target_os = "android"), not(target_os = "ios")))] { let mut c = Command::new("xdg-open"); c.arg(f.parent().unwrap_or(&f)); lancer(c) }
    #[cfg(any(target_os = "android", target_os = "ios"))] { let _ = f; Err("Disponible sur ordinateur seulement.".into()) }
}
