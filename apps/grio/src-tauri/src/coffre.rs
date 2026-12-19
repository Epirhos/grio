//! Coffre local : `grio.json` (espaces, créneaux, tâches, vues) et `notes/<id>.md`.
//!
//! Sécurité :
//! - quatre commandes étroites, aucun chemin fourni par l'interface : le dossier est
//!   toujours celui de l'app, et un identifiant de note n'accepte que [A-Za-z0-9-] ;
//! - tailles plafonnées, JSON vérifié avant écriture ;
//! - écriture atomique (fichier temporaire puis renommage) : une coupure de courant
//!   ne laisse jamais un fichier à moitié écrit.

use serde::Serialize;
use std::fs;
use std::io::{self, Write};
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager, Runtime};

const TAILLE_MAX_ETAT: usize = 20 * 1024 * 1024;
const TAILLE_MAX_NOTE: usize = 5 * 1024 * 1024;
const FICHIER_ETAT: &str = "grio.json";
const DOSSIER_NOTES: &str = "notes";

#[derive(Debug, Serialize, PartialEq)]
pub struct FichierNote {
    pub id: String,
    pub contenu: String,
}

#[derive(Debug, Serialize)]
pub struct Coffre {
    /// Chemin affiché à l'élève (« Ouvrir le dossier du coffre »).
    pub chemin: String,
    pub etat: Option<String>,
    pub notes: Vec<FichierNote>,
}

pub fn id_valide(id: &str) -> bool {
    !id.is_empty() && id.len() <= 64 && id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-')
}

fn ecrire_atomique(chemin: &Path, contenu: &[u8]) -> io::Result<()> {
    let tmp = chemin.with_extension("tmp");
    {
        let mut f = fs::File::create(&tmp)?;
        f.write_all(contenu)?;
        f.sync_all()?;
    }
    fs::rename(&tmp, chemin)
}

fn chemin_note(dossier: &Path, id: &str) -> Result<PathBuf, String> {
    if !id_valide(id) {
        return Err("identifiant de note invalide".into());
    }
    Ok(dossier.join(DOSSIER_NOTES).join(format!("{id}.md")))
}

/* ---------- Logique testable, sans Tauri ---------- */

pub fn charger(dossier: &Path) -> Result<Coffre, String> {
    fs::create_dir_all(dossier.join(DOSSIER_NOTES)).map_err(|e| e.to_string())?;
    let etat = match fs::read_to_string(dossier.join(FICHIER_ETAT)) {
        Ok(s) => Some(s),
        Err(e) if e.kind() == io::ErrorKind::NotFound => None,
        Err(e) => return Err(e.to_string()),
    };
    let mut notes = Vec::new();
    for entree in fs::read_dir(dossier.join(DOSSIER_NOTES)).map_err(|e| e.to_string())? {
        let chemin = entree.map_err(|e| e.to_string())?.path();
        if chemin.extension().and_then(|e| e.to_str()) != Some("md") {
            continue;
        }
        let Some(id) = chemin.file_stem().and_then(|s| s.to_str()).map(str::to_owned) else { continue };
        if !id_valide(&id) {
            continue; // fichier ajouté à la main avec un nom exotique : ignoré, jamais modifié
        }
        if fs::metadata(&chemin).map(|m| m.len() as usize > TAILLE_MAX_NOTE).unwrap_or(true) {
            continue;
        }
        if let Ok(contenu) = fs::read_to_string(&chemin) {
            notes.push(FichierNote { id, contenu });
        }
    }
    notes.sort_by(|a, b| a.id.cmp(&b.id));
    Ok(Coffre { chemin: dossier.display().to_string(), etat, notes })
}

pub fn enregistrer_etat_dans(dossier: &Path, json: &str) -> Result<(), String> {
    if json.len() > TAILLE_MAX_ETAT {
        return Err("état trop volumineux".into());
    }
    let valeur: serde_json::Value = serde_json::from_str(json).map_err(|e| format!("JSON invalide : {e}"))?;
    if !valeur.is_object() {
        return Err("l'état doit être un objet JSON".into());
    }
    fs::create_dir_all(dossier).map_err(|e| e.to_string())?;
    ecrire_atomique(&dossier.join(FICHIER_ETAT), json.as_bytes()).map_err(|e| e.to_string())
}

pub fn enregistrer_note_dans(dossier: &Path, id: &str, contenu: &str) -> Result<(), String> {
    if contenu.len() > TAILLE_MAX_NOTE {
        return Err("note trop volumineuse".into());
    }
    let chemin = chemin_note(dossier, id)?;
    fs::create_dir_all(dossier.join(DOSSIER_NOTES)).map_err(|e| e.to_string())?;
    ecrire_atomique(&chemin, contenu.as_bytes()).map_err(|e| e.to_string())
}

pub fn supprimer_note_dans(dossier: &Path, id: &str) -> Result<(), String> {
    match fs::remove_file(chemin_note(dossier, id)?) {
        Err(e) if e.kind() != io::ErrorKind::NotFound => Err(e.to_string()),
        _ => Ok(()),
    }
}

/* ---------- Commandes exposées à l'interface ---------- */

fn dossier_coffre<R: Runtime>(app: &AppHandle<R>) -> Result<PathBuf, String> {
    Ok(app.path().app_data_dir().map_err(|e| e.to_string())?.join("coffre"))
}

#[tauri::command]
pub async fn charger_coffre<R: Runtime>(app: AppHandle<R>) -> Result<Coffre, String> {
    charger(&dossier_coffre(&app)?)
}

#[tauri::command]
pub async fn enregistrer_etat<R: Runtime>(app: AppHandle<R>, json: String) -> Result<(), String> {
    enregistrer_etat_dans(&dossier_coffre(&app)?, &json)
}

#[tauri::command]
pub async fn enregistrer_note<R: Runtime>(app: AppHandle<R>, id: String, contenu: String) -> Result<(), String> {
    enregistrer_note_dans(&dossier_coffre(&app)?, &id, &contenu)
}

#[tauri::command]
pub async fn supprimer_note<R: Runtime>(app: AppHandle<R>, id: String) -> Result<(), String> {
    supprimer_note_dans(&dossier_coffre(&app)?, &id)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn dossier_temporaire(nom: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("grio-test-{nom}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        d
    }

    #[test]
    fn identifiants() {
        assert!(id_valide("3f2a-b9"));
        for mauvais in ["", "../x", "a/b", "a\\b", "note.md", "é", &"a".repeat(65)] {
            assert!(!id_valide(mauvais), "{mauvais} devrait être refusé");
        }
    }

    #[test]
    fn aller_retour_et_suppression() {
        let d = dossier_temporaire("aller-retour");
        assert!(charger(&d).unwrap().etat.is_none());
        enregistrer_etat_dans(&d, r#"{"version":1}"#).unwrap();
        enregistrer_note_dans(&d, "n1", "---\nid: n1\n---\nBonjour").unwrap();
        fs::write(d.join("notes").join("pas valide!.md"), "x").unwrap();
        let c = charger(&d).unwrap();
        assert_eq!(c.etat.as_deref(), Some(r#"{"version":1}"#));
        assert_eq!(c.notes, vec![FichierNote { id: "n1".into(), contenu: "---\nid: n1\n---\nBonjour".into() }]);
        assert!(!d.join("grio.tmp").exists(), "aucun fichier temporaire ne doit rester");
        supprimer_note_dans(&d, "n1").unwrap();
        supprimer_note_dans(&d, "n1").unwrap(); // idempotent
        assert!(charger(&d).unwrap().notes.is_empty());
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn refus() {
        let d = dossier_temporaire("refus");
        assert!(enregistrer_etat_dans(&d, "[1,2]").is_err());
        assert!(enregistrer_etat_dans(&d, "pas du json").is_err());
        assert!(enregistrer_note_dans(&d, "../../evil", "x").is_err());
        assert!(supprimer_note_dans(&d, "..").is_err());
        let _ = fs::remove_dir_all(&d);
    }
}
