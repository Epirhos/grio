//! Pièces jointes du coffre (J26, ADR 0023) : photos du tableau dans `pieces/<id>.jpg`.
//!
//! Sécurité :
//! - aucun chemin venant de l'interface : un identifiant [A-Za-z0-9-] seulement ;
//! - l'image est décodée et ré-encodée par la vue web (décodeur isolé, EXIF et GPS retirés) ;
//!   ici on n'accepte qu'un JPEG (signature), 8 Mo au plus, 4096 px au plus de côté (lu dans l'en-tête) ;
//! - écriture atomique ; les pièces qui ne servent plus vont dans une corbeille vidée après 30 jours ;
//! - reconnaissance du texte sur l'appareil seulement (Windows.Media.Ocr), dans un fil séparé.

use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime};
use tauri::{AppHandle, Runtime};

use crate::coffre::id_valide;
use crate::ia::dossier_coffre;

pub const TAILLE_MAX_PIECE: usize = 8 * 1024 * 1024;
pub const COTE_MAX: u32 = 4096;
const DOSSIER_PIECES: &str = "pieces";
const CORBEILLE: &str = "corbeille";
const DUREE_CORBEILLE: Duration = Duration::from_secs(30 * 24 * 3600);

fn chemin_piece(dossier: &Path, id: &str) -> Result<PathBuf, String> {
    if !id_valide(id) {
        return Err("identifiant de pièce invalide".into());
    }
    Ok(dossier.join(DOSSIER_PIECES).join(format!("{id}.jpg")))
}

/// Dimensions d'un JPEG, lues dans le premier marqueur SOF (sans décoder l'image).
pub fn dimensions_jpeg(o: &[u8]) -> Option<(u32, u32)> {
    if o.len() < 4 || o[0] != 0xFF || o[1] != 0xD8 {
        return None;
    }
    let mut i = 2;
    while i + 9 < o.len() {
        if o[i] != 0xFF {
            return None;
        }
        let m = o[i + 1];
        if m == 0xFF {
            i += 1;
            continue;
        }
        let long = u16::from_be_bytes([o[i + 2], o[i + 3]]) as usize;
        // SOF0..SOF15 sauf DHT (C4), JPG (C8), DAC (CC).
        if (0xC0..=0xCF).contains(&m) && m != 0xC4 && m != 0xC8 && m != 0xCC {
            let h = u16::from_be_bytes([o[i + 5], o[i + 6]]) as u32;
            let l = u16::from_be_bytes([o[i + 7], o[i + 8]]) as u32;
            return Some((l, h));
        }
        if long < 2 {
            return None;
        }
        i += 2 + long;
    }
    None
}

pub fn verifier_jpeg(o: &[u8]) -> Result<(), String> {
    if o.len() > TAILLE_MAX_PIECE {
        return Err("image trop lourde".into());
    }
    match dimensions_jpeg(o) {
        Some((l, h)) if l > 0 && h > 0 && l <= COTE_MAX && h <= COTE_MAX => Ok(()),
        Some(_) => Err("image trop grande".into()),
        None => Err("ce n'est pas une image JPEG".into()),
    }
}

pub fn enregistrer_piece_dans(dossier: &Path, id: &str, octets: &[u8]) -> Result<(), String> {
    verifier_jpeg(octets)?;
    let chemin = chemin_piece(dossier, id)?;
    fs::create_dir_all(dossier.join(DOSSIER_PIECES)).map_err(|e| e.to_string())?;
    let tmp = chemin.with_extension("tmp");
    {
        let mut f = fs::File::create(&tmp).map_err(|e| e.to_string())?;
        f.write_all(octets).map_err(|e| e.to_string())?;
        f.sync_all().map_err(|e| e.to_string())?;
    }
    fs::rename(&tmp, &chemin).map_err(|e| e.to_string())
}

pub fn lire_piece_dans(dossier: &Path, id: &str) -> Result<Vec<u8>, String> {
    let chemin = chemin_piece(dossier, id)?;
    let chemin = if chemin.is_file() { chemin } else { dossier.join(DOSSIER_PIECES).join(CORBEILLE).join(format!("{id}.jpg")) };
    let o = fs::read(&chemin).map_err(|_| "pièce introuvable".to_string())?;
    if o.len() > TAILLE_MAX_PIECE {
        return Err("pièce trop lourde".into());
    }
    Ok(o)
}

/// Range les pièces : celles qu'aucune note n'utilise vont à la corbeille ; une pièce de nouveau utilisée en revient ;
/// la corbeille est vidée après 30 jours. Renvoie (mises à la corbeille, supprimées).
pub fn ranger_pieces_dans(dossier: &Path, utilisees: &[String], maintenant: SystemTime) -> Result<(usize, usize), String> {
    let racine = dossier.join(DOSSIER_PIECES);
    let corbeille = racine.join(CORBEILLE);
    let utilisees: std::collections::HashSet<&str> = utilisees.iter().map(|s| s.as_str()).filter(|s| id_valide(s)).collect();
    let (mut jetees, mut supprimees) = (0, 0);
    let id_de = |p: &Path| p.file_name().and_then(|n| n.to_str()).and_then(|n| n.strip_suffix(".jpg")).filter(|i| id_valide(i)).map(str::to_owned);
    if let Ok(entrees) = fs::read_dir(&corbeille) {
        for e in entrees.flatten() {
            let Some(id) = id_de(&e.path()) else { continue };
            if utilisees.contains(id.as_str()) {
                let _ = fs::rename(e.path(), racine.join(format!("{id}.jpg")));
                continue;
            }
            let vieille = e.metadata().and_then(|m| m.modified()).map(|t| maintenant.duration_since(t).unwrap_or_default() > DUREE_CORBEILLE).unwrap_or(false);
            if vieille && fs::remove_file(e.path()).is_ok() {
                supprimees += 1;
            }
        }
    }
    if let Ok(entrees) = fs::read_dir(&racine) {
        for e in entrees.flatten() {
            if !e.file_type().map(|t| t.is_file()).unwrap_or(false) {
                continue;
            }
            let Some(id) = id_de(&e.path()) else { continue };
            if !utilisees.contains(id.as_str()) {
                fs::create_dir_all(&corbeille).map_err(|e| e.to_string())?;
                let cible = corbeille.join(format!("{id}.jpg"));
                if fs::rename(e.path(), &cible).is_ok() {
                    // La date de mise à la corbeille fait partir le délai de 30 jours.
                    let _ = fs::File::options().write(true).open(&cible).and_then(|f| f.set_modified(maintenant));
                    jetees += 1;
                }
            }
        }
    }
    Ok((jetees, supprimees))
}

/* ---------- Reconnaissance du texte ---------- */

#[cfg(windows)]
fn ocr(chemin: &Path) -> Result<String, String> {
    use windows::core::HSTRING;
    use windows::Graphics::Imaging::{BitmapDecoder, BitmapPixelFormat, SoftwareBitmap};
    use windows::Media::Ocr::OcrEngine;
    use windows::Storage::{FileAccessMode, StorageFile};
    use windows::Win32::System::WinRT::{RoInitialize, RO_INIT_MULTITHREADED};
    let e = |x: windows::core::Error| x.message().to_string();
    unsafe {
        let _ = RoInitialize(RO_INIT_MULTITHREADED);
    }
    let fichier = StorageFile::GetFileFromPathAsync(&HSTRING::from(chemin.as_os_str())).map_err(e)?.join().map_err(e)?;
    let flux = fichier.OpenAsync(FileAccessMode::Read).map_err(e)?.join().map_err(e)?;
    let decodeur = BitmapDecoder::CreateAsync(&flux).map_err(e)?.join().map_err(e)?;
    let image = decodeur.GetSoftwareBitmapAsync().map_err(e)?.join().map_err(e)?;
    let image = SoftwareBitmap::Convert(&image, BitmapPixelFormat::Gray8).map_err(e)?;
    let moteur = OcrEngine::TryCreateFromUserProfileLanguages()
        .map_err(|_| "Aucune langue de reconnaissance installée sur ce PC (Paramètres › Langue).".to_string())?;
    let resultat = moteur.RecognizeAsync(&image).map_err(e)?.join().map_err(e)?;
    let mut lignes = Vec::new();
    for l in resultat.Lines().map_err(e)? {
        lignes.push(l.Text().map_err(e)?.to_string_lossy());
    }
    Ok(lignes.join("\n"))
}

#[cfg(not(windows))]
fn ocr(_chemin: &Path) -> Result<String, String> {
    Err("indisponible".into())
}

/* ---------- Commandes ---------- */

/// Corps brut = octets du JPEG ; en-tête `x-piece` = identifiant (pas de tableau JSON de 3 millions de nombres).
#[tauri::command]
pub async fn enregistrer_piece<R: Runtime>(app: AppHandle<R>, request: tauri::ipc::Request<'_>) -> Result<(), String> {
    let id = request.headers().get("x-piece").and_then(|v| v.to_str().ok()).ok_or("identifiant manquant")?.to_owned();
    let tauri::ipc::InvokeBody::Raw(octets) = request.body() else { return Err("corps attendu : octets".into()) };
    enregistrer_piece_dans(&dossier_coffre(&app)?, &id, octets)
}

#[tauri::command]
pub async fn lire_piece<R: Runtime>(app: AppHandle<R>, id: String) -> Result<tauri::ipc::Response, String> {
    Ok(tauri::ipc::Response::new(lire_piece_dans(&dossier_coffre(&app)?, &id)?))
}

#[tauri::command]
pub async fn ranger_pieces<R: Runtime>(app: AppHandle<R>, utilisees: Vec<String>) -> Result<(usize, usize), String> {
    if utilisees.len() > 100_000 {
        return Err("liste trop longue".into());
    }
    ranger_pieces_dans(&dossier_coffre(&app)?, &utilisees, SystemTime::now())
}

/// Texte reconnu sur la photo, sur l'appareil ; « indisponible » sans moteur. 15 s au plus.
#[tauri::command]
pub async fn reconnaitre_texte<R: Runtime>(app: AppHandle<R>, id: String) -> Result<String, String> {
    let chemin = chemin_piece(&dossier_coffre(&app)?, &id)?;
    if !chemin.is_file() {
        return Err("pièce introuvable".into());
    }
    let tache = tauri::async_runtime::spawn_blocking(move || ocr(&chemin));
    match tokio::time::timeout(Duration::from_secs(15), tache).await {
        Ok(Ok(r)) => r,
        Ok(Err(_)) => Err("la reconnaissance a échoué".into()),
        Err(_) => Err("la reconnaissance a pris trop de temps".into()),
    }
}

/// Image PNG à reconnaître sans la garder (J51 : écriture manuscrite rendue en noir sur blanc).
/// Fichier temporaire supprimé aussitôt ; 12 Mo au plus ; signature PNG vérifiée.
pub fn verifier_png(o: &[u8]) -> Result<(), String> {
    if o.len() > 12 * 1024 * 1024 { return Err("image trop lourde".into()); }
    if !o.starts_with(b"\x89PNG\r\n\x1a\n") { return Err("image PNG attendue".into()); }
    Ok(())
}

#[tauri::command]
pub async fn reconnaitre_image(request: tauri::ipc::Request<'_>) -> Result<String, String> {
    let tauri::ipc::InvokeBody::Raw(octets) = request.body() else { return Err("corps attendu : octets".into()) };
    verifier_png(octets)?;
    let n = SystemTime::now().duration_since(SystemTime::UNIX_EPOCH).map(|d| d.as_nanos()).unwrap_or(0);
    let chemin = std::env::temp_dir().join(format!("grio-ocr-{}-{n}.png", std::process::id()));
    fs::write(&chemin, octets).map_err(|e| e.to_string())?;
    let tache = tauri::async_runtime::spawn_blocking(move || {
        let r = ocr(&chemin);
        let _ = fs::remove_file(&chemin);
        r
    });
    match tokio::time::timeout(Duration::from_secs(15), tache).await {
        Ok(Ok(r)) => r,
        Ok(Err(_)) => Err("la reconnaissance a échoué".into()),
        Err(_) => Err("la reconnaissance a pris trop de temps".into()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn png_seulement() {
        assert!(verifier_png(b"\x89PNG\r\n\x1a\n....").is_ok());
        assert!(verifier_png(b"\xFF\xD8\xFF").is_err());
    }

    fn jpeg(l: u16, h: u16) -> Vec<u8> {
        let mut o = vec![0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x04, 0x00, 0x00, 0xFF, 0xC0, 0x00, 0x11, 0x08];
        o.extend_from_slice(&h.to_be_bytes());
        o.extend_from_slice(&l.to_be_bytes());
        o.extend_from_slice(&[0x03; 12]);
        o
    }

    #[test]
    fn dimensions_et_verification() {
        assert_eq!(dimensions_jpeg(&jpeg(2000, 1500)), Some((2000, 1500)));
        assert!(verifier_jpeg(&jpeg(2000, 1500)).is_ok());
        assert!(verifier_jpeg(&jpeg(5000, 100)).is_err());
        assert!(verifier_jpeg(b"\x89PNG....").is_err());
        assert!(verifier_jpeg(&[0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x01]).is_err());
    }

    /// Vrai moteur : `GRIO_OCR_IMAGE=chemin.jpg cargo test ocr_reel -- --ignored --nocapture`.
    #[test]
    #[ignore]
    fn ocr_reel() {
        let chemin = std::env::var("GRIO_OCR_IMAGE").expect("GRIO_OCR_IMAGE");
        let texte = ocr(Path::new(&chemin)).unwrap();
        println!("--- texte reconnu ---\n{texte}\n---");
        assert!(texte.to_lowercase().contains("tcp"));
    }

    #[test]
    fn corbeille_et_retour() {
        let d = std::env::temp_dir().join(format!("grio-pieces-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        enregistrer_piece_dans(&d, "p1", &jpeg(10, 10)).unwrap();
        enregistrer_piece_dans(&d, "p2", &jpeg(10, 10)).unwrap();
        assert!(enregistrer_piece_dans(&d, "../x", &jpeg(10, 10)).is_err());
        let t0 = SystemTime::now();
        assert_eq!(ranger_pieces_dans(&d, &["p1".into()], t0).unwrap(), (1, 0));
        assert!(lire_piece_dans(&d, "p2").is_ok(), "encore lisible depuis la corbeille");
        // De nouveau utilisée : elle revient.
        assert_eq!(ranger_pieces_dans(&d, &["p1".into(), "p2".into()], t0).unwrap(), (0, 0));
        assert!(d.join("pieces/p2.jpg").is_file());
        ranger_pieces_dans(&d, &["p1".into()], t0).unwrap();
        assert_eq!(ranger_pieces_dans(&d, &["p1".into()], t0 + Duration::from_secs(31 * 24 * 3600)).unwrap(), (0, 1));
        let _ = fs::remove_dir_all(&d);
    }
}
