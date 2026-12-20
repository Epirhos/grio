//! Assistant IA (ADR 0008) : l'app ne parle jamais à une IA. Elle montre seulement
//! le journal d'accès écrit par le serveur MCP (lecture seule, plafonnée), permet de
//! l'effacer, et donne le chemin du serveur embarqué pour la configuration de l'assistant.

use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use tauri::{path::BaseDirectory, AppHandle, Manager, Runtime};

const FICHIER_JOURNAL: &str = "acces-ia.jsonl";
/// On ne renvoie que la fin du journal : 500 entrées au plus, 2 Mo lus au plus.
const ENTREES_MAX: usize = 500;
const OCTETS_MAX: u64 = 2 * 1024 * 1024;

pub fn lire_journal_dans(dossier: &Path) -> Result<Vec<String>, String> {
    let chemin = dossier.join(FICHIER_JOURNAL);
    let meta = match fs::symlink_metadata(&chemin) {
        Ok(m) => m,
        Err(e) if e.kind() == io::ErrorKind::NotFound => return Ok(vec![]),
        Err(e) => return Err(e.to_string()),
    };
    if !meta.is_file() {
        return Err("journal d'accès invalide".into());
    }
    let octets = fs::read(&chemin).map_err(|e| e.to_string())?;
    let debut = octets.len().saturating_sub(OCTETS_MAX as usize);
    let texte = String::from_utf8_lossy(&octets[debut..]);
    let lignes: Vec<String> = texte
        .lines()
        .skip(if debut > 0 { 1 } else { 0 }) // première ligne coupée
        .filter(|l| serde_json::from_str::<serde_json::Value>(l).map(|v| v.is_object()).unwrap_or(false))
        .map(str::to_owned)
        .collect();
    let n = lignes.len();
    Ok(lignes.into_iter().skip(n.saturating_sub(ENTREES_MAX)).collect())
}

pub fn effacer_journal_dans(dossier: &Path) -> Result<(), String> {
    let chemin = dossier.join(FICHIER_JOURNAL);
    match fs::symlink_metadata(&chemin) {
        Ok(m) if m.is_file() => fs::remove_file(&chemin).map_err(|e| e.to_string()),
        Ok(_) => Err("journal d'accès invalide".into()),
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(()),
        Err(e) => Err(e.to_string()),
    }
}

pub(crate) fn dossier_coffre<R: Runtime>(app: &AppHandle<R>) -> Result<PathBuf, String> {
    Ok(app.path().app_data_dir().map_err(|e| e.to_string())?.join("coffre"))
}

#[derive(serde::Serialize)]
pub struct InfosMcp {
    /// Chemin du serveur MCP embarqué (absent en développement si non construit).
    pub serveur: Option<String>,
    pub coffre: String,
}

#[tauri::command]
pub async fn journal_ia<R: Runtime>(app: AppHandle<R>) -> Result<Vec<String>, String> {
    lire_journal_dans(&dossier_coffre(&app)?)
}

#[tauri::command]
pub async fn effacer_journal_ia<R: Runtime>(app: AppHandle<R>) -> Result<(), String> {
    effacer_journal_dans(&dossier_coffre(&app)?)
}

#[tauri::command]
pub async fn infos_mcp<R: Runtime>(app: AppHandle<R>) -> Result<InfosMcp, String> {
    let serveur = app
        .path()
        .resolve("mcp/grio-mcp.js", BaseDirectory::Resource)
        .ok()
        .filter(|p| p.is_file())
        .map(|p| p.to_string_lossy().trim_start_matches(r"\\?\").to_owned());
    Ok(InfosMcp { serveur, coffre: dossier_coffre(&app)?.to_string_lossy().into_owned() })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn journal_plafonne_et_tolerant() {
        let d = std::env::temp_dir().join(format!("grio-test-ia-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).unwrap();
        assert!(lire_journal_dans(&d).unwrap().is_empty());
        let mut s = String::new();
        for i in 0..600 {
            s.push_str(&format!("{{\"date\":\"{i}\"}}\n"));
        }
        s.push_str("pas du json\n");
        fs::write(d.join(FICHIER_JOURNAL), s).unwrap();
        let j = lire_journal_dans(&d).unwrap();
        assert_eq!(j.len(), ENTREES_MAX);
        assert_eq!(j.last().unwrap(), "{\"date\":\"599\"}");
        effacer_journal_dans(&d).unwrap();
        effacer_journal_dans(&d).unwrap();
        assert!(lire_journal_dans(&d).unwrap().is_empty());
        fs::create_dir(d.join(FICHIER_JOURNAL)).unwrap();
        assert!(lire_journal_dans(&d).is_err());
        assert!(effacer_journal_dans(&d).is_err());
        let _ = fs::remove_dir_all(&d);
    }
}
