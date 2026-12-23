//! Documents joints aux notes (J50, ADR 0047) : PDF, Word, Markdown, texte dans `documents/<id>.<ext>`.
//!
//! Sécurité :
//! - aucun chemin venant de l'interface : un identifiant [A-Za-z0-9-] et une extension d'une liste fermée ;
//! - signature vérifiée (PDF « %PDF- », Word = zip « PK\x03\x04 », texte en UTF-8 valide), 50 Mo au plus ;
//! - écriture atomique ; jamais d'exécutable : seules ces quatre extensions existent dans le dossier ;
//! - un document ne s'affiche dans Sources que par son adresse exacte, autorisée une seule fois par Rust ;
//! - ménage (J51) : un document qu'aucune note n'utilise va dans `documents/corbeille`, vidée après 30 jours.

use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime};
use tauri::{AppHandle, Runtime, Url};

use crate::coffre::id_valide;
use crate::ia::dossier_coffre;

pub const TAILLE_MAX_DOCUMENT: usize = 50 * 1024 * 1024;
const DOSSIER: &str = "documents";
const EXTENSIONS: [&str; 4] = ["pdf", "docx", "md", "txt"];
const CORBEILLE: &str = "corbeille";
const DUREE_CORBEILLE: Duration = Duration::from_secs(30 * 24 * 3600);

pub fn chemin_document(dossier: &Path, id: &str, ext: &str) -> Result<PathBuf, String> {
    if !id_valide(id) { return Err("identifiant de document invalide".into()); }
    if !EXTENSIONS.contains(&ext) { return Err("type de document non pris en charge".into()); }
    Ok(dossier.join(DOSSIER).join(format!("{id}.{ext}")))
}

/// Le document, ou sa copie dans la corbeille (une note restaurée le retrouve).
fn chemin_existant(dossier: &Path, id: &str, ext: &str) -> Result<PathBuf, String> {
    let chemin = chemin_document(dossier, id, ext)?;
    if chemin.is_file() { return Ok(chemin); }
    Ok(dossier.join(DOSSIER).join(CORBEILLE).join(format!("{id}.{ext}")))
}

/// Range les documents : ceux qu'aucune note n'utilise vont à la corbeille ; un document de nouveau utilisé en revient ;
/// la corbeille est vidée après 30 jours. Renvoie (mis à la corbeille, supprimés).
pub fn ranger_documents_dans(dossier: &Path, utilises: &[String], maintenant: SystemTime) -> Result<(usize, usize), String> {
    let racine = dossier.join(DOSSIER);
    let corbeille = racine.join(CORBEILLE);
    let utilises: std::collections::HashSet<&str> = utilises.iter().map(|s| s.as_str()).filter(|s| id_valide(s)).collect();
    // Seuls les fichiers « <id>.<extension connue> » sont touchés ; tout le reste est ignoré.
    let nom_de = |p: &Path| -> Option<(String, String)> {
        let n = p.file_name()?.to_str()?;
        let (id, ext) = n.rsplit_once('.')?;
        (id_valide(id) && EXTENSIONS.contains(&ext)).then(|| (id.to_owned(), ext.to_owned()))
    };
    let (mut jetes, mut supprimes) = (0, 0);
    if let Ok(entrees) = fs::read_dir(&corbeille) {
        for e in entrees.flatten() {
            let Some((id, ext)) = nom_de(&e.path()) else { continue };
            if utilises.contains(id.as_str()) {
                let _ = fs::rename(e.path(), racine.join(format!("{id}.{ext}")));
                continue;
            }
            let vieux = e.metadata().and_then(|m| m.modified()).map(|t| maintenant.duration_since(t).unwrap_or_default() > DUREE_CORBEILLE).unwrap_or(false);
            if vieux && fs::remove_file(e.path()).is_ok() { supprimes += 1; }
        }
    }
    if let Ok(entrees) = fs::read_dir(&racine) {
        for e in entrees.flatten() {
            if !e.file_type().map(|t| t.is_file()).unwrap_or(false) { continue; }
            let Some((id, ext)) = nom_de(&e.path()) else { continue };
            if utilises.contains(id.as_str()) { continue; }
            fs::create_dir_all(&corbeille).map_err(|e| e.to_string())?;
            let cible = corbeille.join(format!("{id}.{ext}"));
            if fs::rename(e.path(), &cible).is_ok() {
                // La date de mise à la corbeille fait partir le délai de 30 jours.
                let _ = fs::File::options().write(true).open(&cible).and_then(|f| f.set_modified(maintenant));
                jetes += 1;
            }
        }
    }
    Ok((jetes, supprimes))
}

pub fn verifier_document(ext: &str, o: &[u8]) -> Result<(), String> {
    if o.len() > TAILLE_MAX_DOCUMENT { return Err("document trop lourd (50 Mo au plus)".into()); }
    let ok = match ext {
        "pdf" => o.starts_with(b"%PDF-"),
        "docx" => o.starts_with(b"PK\x03\x04"),
        "md" | "txt" => std::str::from_utf8(o).is_ok(),
        _ => false,
    };
    if ok { Ok(()) } else { Err("le contenu ne correspond pas au type du fichier".into()) }
}

pub fn enregistrer_document_dans(dossier: &Path, id: &str, ext: &str, octets: &[u8]) -> Result<(), String> {
    verifier_document(ext, octets)?;
    let chemin = chemin_document(dossier, id, ext)?;
    fs::create_dir_all(dossier.join(DOSSIER)).map_err(|e| e.to_string())?;
    let tmp = chemin.with_extension("tmp");
    {
        let mut f = fs::File::create(&tmp).map_err(|e| e.to_string())?;
        f.write_all(octets).map_err(|e| e.to_string())?;
        f.sync_all().map_err(|e| e.to_string())?;
    }
    fs::rename(&tmp, &chemin).map_err(|e| e.to_string())
}

/// Adresse `file://` d'un document existant du coffre.
#[cfg_attr(mobile, allow(dead_code))]
pub fn url_document<R: Runtime>(app: &AppHandle<R>, id: &str, ext: &str) -> Result<Url, String> {
    let chemin = chemin_existant(&dossier_coffre(app)?, id, ext)?;
    if !chemin.is_file() { return Err("Document introuvable dans le coffre.".into()); }
    Url::from_file_path(&chemin).map_err(|_| "Adresse du document invalide.".to_string())
}

/* ---------- Commandes ---------- */

/// Corps brut = octets ; en-têtes `x-document` (identifiant) et `x-extension`.
#[tauri::command]
pub async fn enregistrer_document<R: Runtime>(app: AppHandle<R>, request: tauri::ipc::Request<'_>) -> Result<(), String> {
    let entete = |n: &str| request.headers().get(n).and_then(|v| v.to_str().ok()).map(str::to_owned);
    let id = entete("x-document").ok_or("identifiant manquant")?;
    let ext = entete("x-extension").ok_or("extension manquante")?;
    let tauri::ipc::InvokeBody::Raw(octets) = request.body() else { return Err("corps attendu : octets".into()) };
    enregistrer_document_dans(&dossier_coffre(&app)?, &id, &ext, octets)
}

#[tauri::command]
pub async fn lire_document<R: Runtime>(app: AppHandle<R>, id: String, extension: String) -> Result<tauri::ipc::Response, String> {
    let chemin = chemin_existant(&dossier_coffre(&app)?, &id, &extension)?;
    let o = fs::read(&chemin).map_err(|_| "document introuvable".to_string())?;
    if o.len() > TAILLE_MAX_DOCUMENT { return Err("document trop lourd".into()); }
    Ok(tauri::ipc::Response::new(o))
}

#[tauri::command]
pub async fn ranger_documents<R: Runtime>(app: AppHandle<R>, utilises: Vec<String>) -> Result<(usize, usize), String> {
    ranger_documents_dans(&dossier_coffre(&app)?, &utilises, SystemTime::now())
}

/// Ouvre le document avec l'application du système (Word, lecteur PDF…). Extensions de la liste fermée seulement.
#[cfg(desktop)]
#[tauri::command]
pub fn ouvrir_document_systeme<R: Runtime>(app: AppHandle<R>, id: String, extension: String) -> Result<(), String> {
    use std::process::Command;
    let chemin = chemin_existant(&dossier_coffre(&app)?, &id, &extension)?;
    if !chemin.is_file() { return Err("Document introuvable dans le coffre.".into()); }
    #[cfg(target_os = "windows")] let mut c = { let mut c = Command::new("rundll32.exe"); c.arg("url.dll,FileProtocolHandler").arg(&chemin); c };
    #[cfg(target_os = "macos")] let mut c = { let mut c = Command::new("open"); c.arg(&chemin); c };
    #[cfg(all(unix, not(target_os = "macos")))] let mut c = { let mut c = Command::new("xdg-open"); c.arg(&chemin); c };
    c.spawn().map(|_| ()).map_err(|_| "Aucune application n'a pu ouvrir ce document.".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn signatures_et_chemins() {
        assert!(verifier_document("pdf", b"%PDF-1.7 ...").is_ok());
        assert!(verifier_document("pdf", b"MZ\x90\x00").is_err());
        assert!(verifier_document("docx", b"PK\x03\x04....").is_ok());
        assert!(verifier_document("txt", &[0xff, 0xfe, 0x00]).is_err());
        let d = Path::new("coffre");
        assert!(chemin_document(d, "a-1", "pdf").is_ok());
        assert!(chemin_document(d, "../x", "pdf").is_err());
        assert!(chemin_document(d, "a", "exe").is_err());
    }

    #[test]
    fn ecriture_atomique() {
        let d = std::env::temp_dir().join(format!("grio-doc-{}", std::process::id()));
        enregistrer_document_dans(&d, "d1", "pdf", b"%PDF-1.4 test").unwrap();
        assert!(d.join("documents/d1.pdf").is_file());
        assert!(enregistrer_document_dans(&d, "d2", "pdf", b"pas un pdf").is_err());
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn corbeille_des_documents() {
        let d = std::env::temp_dir().join(format!("grio-doc-menage-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        enregistrer_document_dans(&d, "garde", "pdf", b"%PDF-1.4 a").unwrap();
        enregistrer_document_dans(&d, "jete", "md", b"# b").unwrap();
        fs::write(d.join("documents/autre.exe"), b"x").unwrap();
        let t0 = SystemTime::now();
        assert_eq!(ranger_documents_dans(&d, &["garde".into()], t0).unwrap(), (1, 0));
        assert!(d.join("documents/corbeille/jete.md").is_file());
        assert!(d.join("documents/autre.exe").is_file(), "fichier inconnu jamais touché");
        assert!(chemin_existant(&d, "jete", "md").unwrap().is_file(), "encore lisible depuis la corbeille");
        // De nouveau utilisé : il revient.
        assert_eq!(ranger_documents_dans(&d, &["garde".into(), "jete".into()], t0).unwrap(), (0, 0));
        assert!(d.join("documents/jete.md").is_file());
        ranger_documents_dans(&d, &["garde".into()], t0).unwrap();
        assert_eq!(ranger_documents_dans(&d, &["garde".into()], t0 + Duration::from_secs(31 * 24 * 3600)).unwrap(), (0, 1));
        let _ = fs::remove_dir_all(&d);
    }
}
