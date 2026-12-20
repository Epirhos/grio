//! Recherche par le sens (J40, ADR 0037) : modèle d'embeddings statique Model2Vec (potion-multilingual-128M, MIT),
//! en Rust pur. Un vecteur par token, moyenne, normalisation : 0,2 ms par texte sur CPU, sans GPU ni DLL.
//!
//! - Téléchargé à la demande depuis une révision figée, empreintes SHA-256 vérifiées. Les poids (512 Mo en f32) sont
//!   quantifiés en int8 au fil du téléchargement : 128 Mo sur le disque, jamais le fichier complet.
//! - Chargé au premier usage, libéré après 2 min sans usage.
//! - Aucun vecteur de note n'est écrit sur le disque : tout reste en mémoire, rien ne sort de l'appareil.

use serde::Serialize;
use sha2::{Digest, Sha256};
use std::fs::{self, File};
use std::io::{BufWriter, Read, Write};
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager};

const REVISION: &str = "https://huggingface.co/minishlab/potion-multilingual-128M/resolve/73908c3438cf03b6a01bcb9611d62b23d0726f08";
const SHA_TOKENIZER: &str = "19f1909063da3cfe3bd83a782381f040dccea475f4816de11116444a73e1b6a1";
const SHA_POIDS: &str = "14b5eb39cb4ce5666da8ad1f3dc6be4346e9b2d601c073302fa0a31bf7943397";
const TAILLE_TOKENIZER: u64 = 18_616_131;
const TAILLE_POIDS: u64 = 512_361_560;
const LIGNES: usize = 500_353;
const DIM: usize = 256;
const MAGIE: &[u8; 8] = b"GRIOSNS1";
const INACTIF: Duration = Duration::from_secs(120);
const TEXTES_MAX: usize = 512;
const CARACTERES_MAX: usize = 4_000;

struct Moteur { tok: tokenizers::Tokenizer, echelles: Vec<f32>, poids: Vec<i8>, utilise: Instant }

static MOTEUR: Mutex<Option<Moteur>> = Mutex::new(None);
static EN_COURS: AtomicBool = AtomicBool::new(false);
static ANNULER: AtomicBool = AtomicBool::new(false);
static FAIT: AtomicU64 = AtomicU64::new(0);
static VEILLEUR: OnceLock<()> = OnceLock::new();

fn dossier(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(app.path().app_data_dir().map_err(|e| e.to_string())?.join("sens"))
}

#[derive(Serialize)]
pub struct EtatSens { installe: bool, telechargement: Option<(u64, u64)>, charge: bool, taille_disque: u64 }

#[tauri::command]
pub fn sens_etat(app: AppHandle) -> Result<EtatSens, String> {
    let d = dossier(&app)?;
    let taille = |n: &str| fs::metadata(d.join(n)).map(|m| m.len()).unwrap_or(0);
    let installe = taille("vecteurs.bin") > 0 && taille("tokenizer.json") > 0;
    Ok(EtatSens {
        installe,
        telechargement: EN_COURS.load(Ordering::SeqCst).then(|| (FAIT.load(Ordering::SeqCst), TAILLE_TOKENIZER + TAILLE_POIDS)),
        charge: MOTEUR.lock().map(|m| m.is_some()).unwrap_or(false),
        taille_disque: taille("vecteurs.bin") + taille("tokenizer.json"),
    })
}

fn agent() -> ureq::Agent {
    ureq::Agent::config_builder()
        .timeout_connect(Some(Duration::from_secs(20)))
        .timeout_recv_body(Some(Duration::from_secs(60)))
        .https_only(true)
        .max_redirects(5)
        .user_agent("Grio (modele local)")
        .build()
        .into()
}

/// Lit un flux par blocs en tenant le compte, la progression et l'annulation à jour.
fn lire_tout(source: &mut dyn Read, mut sur_bloc: impl FnMut(&[u8]) -> Result<(), String>, signaler: &dyn Fn(u64)) -> Result<(), String> {
    let mut tampon = vec![0u8; 1 << 16];
    let mut dernier = Instant::now();
    loop {
        if ANNULER.load(Ordering::SeqCst) { return Err("annulé".into()); }
        let n = source.read(&mut tampon).map_err(|_| "Connexion interrompue.".to_string())?;
        if n == 0 { return Ok(()); }
        sur_bloc(&tampon[..n])?;
        let f = FAIT.fetch_add(n as u64, Ordering::SeqCst) + n as u64;
        if dernier.elapsed() > Duration::from_millis(250) {
            dernier = Instant::now();
            signaler(f);
        }
    }
}

fn telecharger(app: &AppHandle) -> Result<(), String> {
    let d = dossier(app)?;
    fs::create_dir_all(&d).map_err(|e| e.to_string())?;
    let agent = agent();
    let app2 = app.clone();
    let signaler = move |f: u64| { let _ = app2.emit("grio://sens-progression", (f, TAILLE_TOKENIZER + TAILLE_POIDS)); };
    let ouvrir = |nom: &str, taille: u64| -> Result<ureq::Body, String> {
        let rep = agent.get(&format!("{REVISION}/{nom}")).call().map_err(|_| "Téléchargement impossible (pas de réseau ?).".to_string())?;
        let annonce = rep.headers().get("content-length").and_then(|v| v.to_str().ok()).and_then(|v| v.parse::<u64>().ok());
        if annonce.is_some_and(|t| t != taille) { return Err("Fichier inattendu sur le serveur : rien n'est installé.".into()); }
        Ok(rep.into_body())
    };

    // 1. Tokenizer (18 Mo), vérifié avant d'être gardé.
    let mut corps = ouvrir("tokenizer.json", TAILLE_TOKENIZER)?;
    let mut contenu = Vec::with_capacity(TAILLE_TOKENIZER as usize);
    let mut h = Sha256::new();
    lire_tout(&mut corps.as_reader(), |b| {
        if contenu.len() + b.len() > TAILLE_TOKENIZER as usize { return Err("Fichier trop grand : rien n'est installé.".into()); }
        h.update(b); contenu.extend_from_slice(b); Ok(())
    }, &signaler)?;
    if hex(&h.finalize()) != SHA_TOKENIZER { return Err("Empreinte du fichier incorrecte : rien n'est installé.".into()); }

    // 2. Poids, quantifiés au fil de l'eau.
    let mut corps = ouvrir("model.safetensors", TAILLE_POIDS)?;
    let provisoire = d.join("vecteurs.bin.part");
    if let Err(e) = quantifier(&mut corps.as_reader(), &provisoire, &signaler) { let _ = fs::remove_file(&provisoire); return Err(e); }
    // Écriture atomique : le modèle n'existe qu'une fois vérifié et complet.
    fs::write(d.join("tokenizer.json.part"), &contenu).map_err(|e| e.to_string())?;
    fs::rename(d.join("tokenizer.json.part"), d.join("tokenizer.json")).map_err(|e| e.to_string())?;
    fs::rename(&provisoire, d.join("vecteurs.bin")).map_err(|e| e.to_string())?;
    Ok(())
}

/// Poids safetensors (500 353 × 256 f32) → int8, une échelle par ligne, empreinte du flux vérifiée.
/// Format écrit : « GRIOSNS1 », lignes, dimension, poids int8, puis échelles f32.
fn quantifier(source: &mut dyn Read, provisoire: &std::path::Path, signaler: &dyn Fn(u64)) -> Result<(), String> {
    let mut sortie = BufWriter::new(File::create(provisoire).map_err(|e| e.to_string())?);
    sortie.write_all(MAGIE).and_then(|_| sortie.write_all(&(LIGNES as u32).to_le_bytes())).and_then(|_| sortie.write_all(&(DIM as u32).to_le_bytes()))
        .map_err(|e| e.to_string())?;
    let mut h = Sha256::new();
    let mut recu: u64 = 0;
    let mut entete: Option<usize> = None;
    let mut tampon: Vec<u8> = Vec::new();
    let mut echelles: Vec<f32> = Vec::with_capacity(LIGNES);
    let mut q = vec![0i8; DIM];
    let ligne_octets = DIM * 4;
    lire_tout(source, |b| {
        recu += b.len() as u64;
        if recu > TAILLE_POIDS { return Err("Fichier trop grand : rien n'est installé.".into()); }
        h.update(b);
        tampon.extend_from_slice(b);
        if entete.is_none() && tampon.len() >= 8 {
            let n = u64::from_le_bytes(tampon[..8].try_into().unwrap()) as usize;
            if n > 4096 { return Err("Fichier inattendu : rien n'est installé.".into()); }
            if tampon.len() < 8 + n { return Ok(()); }
            entete = Some(8 + n);
            tampon.drain(..8 + n);
        }
        if entete.is_none() { return Ok(()); }
        let complets = tampon.len() / ligne_octets;
        for l in 0..complets {
            let r = &tampon[l * ligne_octets..(l + 1) * ligne_octets];
            let mut m = 0f32;
            for c in r.chunks_exact(4) { m = m.max(f32::from_le_bytes(c.try_into().unwrap()).abs()); }
            let e = if m > 0.0 { m / 127.0 } else { 1.0 };
            for (j, c) in r.chunks_exact(4).enumerate() { q[j] = (f32::from_le_bytes(c.try_into().unwrap()) / e).round().clamp(-127.0, 127.0) as i8; }
            echelles.push(e);
            sortie.write_all(unsafe { std::slice::from_raw_parts(q.as_ptr() as *const u8, DIM) }).map_err(|e| e.to_string())?;
        }
        tampon.drain(..complets * ligne_octets);
        Ok(())
    }, signaler)?;
    if hex(&h.finalize()) != SHA_POIDS || echelles.len() != LIGNES {
        return Err("Empreinte du modèle incorrecte : rien n'est installé.".into());
    }
    for e in &echelles { sortie.write_all(&e.to_le_bytes()).map_err(|e| e.to_string())?; }
    sortie.flush().map_err(|e| e.to_string())
}

fn hex(o: &[u8]) -> String { o.iter().map(|b| format!("{b:02x}")).collect() }

#[tauri::command]
pub fn sens_installer(app: AppHandle) -> Result<(), String> {
    if EN_COURS.swap(true, Ordering::SeqCst) { return Ok(()); }
    ANNULER.store(false, Ordering::SeqCst);
    FAIT.store(0, Ordering::SeqCst);
    std::thread::spawn(move || {
        let r = telecharger(&app);
        if r.is_err() { if let Ok(d) = dossier(&app) { let _ = fs::remove_file(d.join("vecteurs.bin.part")); let _ = fs::remove_file(d.join("tokenizer.json.part")); } }
        EN_COURS.store(false, Ordering::SeqCst);
        let _ = app.emit("grio://sens-fin", r.err());
    });
    Ok(())
}

#[tauri::command]
pub fn sens_annuler() { ANNULER.store(true, Ordering::SeqCst); }

#[tauri::command]
pub fn sens_supprimer(app: AppHandle) -> Result<(), String> {
    if let Ok(mut m) = MOTEUR.lock() { *m = None; }
    let d = dossier(&app)?;
    if d.exists() { fs::remove_dir_all(&d).map_err(|e| e.to_string())?; }
    Ok(())
}

fn charger(app: &AppHandle) -> Result<Moteur, String> {
    let d = dossier(app)?;
    let tok = tokenizers::Tokenizer::from_file(d.join("tokenizer.json")).map_err(|_| "Modèle illisible : le réinstaller.".to_string())?;
    let mut brut = Vec::new();
    File::open(d.join("vecteurs.bin")).and_then(|mut f| f.read_to_end(&mut brut)).map_err(|_| "Modèle absent.".to_string())?;
    let attendu = 16 + LIGNES * DIM + LIGNES * 4;
    if brut.len() != attendu || &brut[..8] != MAGIE { return Err("Modèle abîmé : le réinstaller.".into()); }
    let echelles = brut[16 + LIGNES * DIM..].chunks_exact(4).map(|c| f32::from_le_bytes(c.try_into().unwrap())).collect();
    brut.truncate(16 + LIGNES * DIM);
    brut.drain(..16);
    let poids: Vec<i8> = brut.into_iter().map(|b| b as i8).collect();
    Ok(Moteur { tok, echelles, poids, utilise: Instant::now() })
}

/// Vecteur normalisé d'un texte : moyenne des vecteurs de ses tokens.
fn vecteur(m: &Moteur, texte: &str) -> Vec<f32> {
    let mut v = vec![0f32; DIM];
    if let Ok(enc) = m.tok.encode(texte, false) {
        for &id in enc.get_ids() {
            let l = id as usize;
            if l >= LIGNES { continue; }
            let e = m.echelles[l];
            for (j, x) in m.poids[l * DIM..(l + 1) * DIM].iter().enumerate() { v[j] += *x as f32 * e; }
        }
    }
    let n = v.iter().map(|x| x * x).sum::<f32>().sqrt();
    if n > 0.0 { v.iter_mut().for_each(|x| *x /= n); }
    v
}

/// Libère le modèle après 2 min sans usage (RAM rendue au système).
fn veiller() {
    VEILLEUR.get_or_init(|| {
        std::thread::spawn(|| loop {
            std::thread::sleep(Duration::from_secs(30));
            if let Ok(mut m) = MOTEUR.lock() { if m.as_ref().is_some_and(|x| x.utilise.elapsed() > INACTIF) { *m = None; } }
        });
    });
}

/// Vecteurs de textes bornés (512 textes de 4 000 caractères au plus par appel).
#[tauri::command]
pub async fn sens_vecteurs(app: AppHandle, textes: Vec<String>) -> Result<Vec<Vec<f32>>, String> {
    if textes.len() > TEXTES_MAX { return Err("Trop de textes à la fois.".into()); }
    tauri::async_runtime::spawn_blocking(move || {
        let mut g = MOTEUR.lock().map_err(|_| "Moteur indisponible.".to_string())?;
        if g.is_none() { *g = Some(charger(&app)?); veiller(); }
        let m = g.as_mut().unwrap();
        m.utilise = Instant::now();
        Ok(textes.iter().map(|t| { let t: String = t.chars().take(CARACTERES_MAX).collect(); vecteur(m, &t) }).collect())
    }).await.map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn hex_minuscule() { assert_eq!(hex(&[0x0f, 0xa0]), "0fa0"); }

    /// Modèle réel (GRIO_MODELE_SENS = dossier contenant model.safetensors et tokenizer.json) :
    /// quantification, chargement, et la cellule est bien plus proche de l'énergie que la Bastille.
    #[test]
    #[ignore]
    fn modele_reel() {
        let d = PathBuf::from(std::env::var("GRIO_MODELE_SENS").unwrap());
        let sortie = std::env::temp_dir().join("grio-vecteurs-test.bin");
        quantifier(&mut File::open(d.join("model.safetensors")).unwrap(), &sortie, &|_| {}).unwrap();
        let mut brut = Vec::new();
        File::open(&sortie).unwrap().read_to_end(&mut brut).unwrap();
        let echelles = brut[16 + LIGNES * DIM..].chunks_exact(4).map(|c| f32::from_le_bytes(c.try_into().unwrap())).collect();
        let poids = brut[16..16 + LIGNES * DIM].iter().map(|&b| b as i8).collect();
        let m = Moteur { tok: tokenizers::Tokenizer::from_file(d.join("tokenizer.json")).unwrap(), echelles, poids, utilise: Instant::now() };
        let t = Instant::now();
        let q = vecteur(&m, "énergie de la cellule");
        let a = vecteur(&m, "La mitochondrie produit l'ATP par la respiration cellulaire.");
        let b = vecteur(&m, "La prise de la Bastille en 1789.");
        let ecoule = t.elapsed();
        let cos = |x: &[f32], y: &[f32]| x.iter().zip(y).map(|(p, q)| p * q).sum::<f32>();
        println!("cellule {:.3} bastille {:.3} en {:?}", cos(&q, &a), cos(&q, &b), ecoule);
        assert!(cos(&q, &a) > cos(&q, &b) + 0.1);
        assert!(ecoule < Duration::from_secs(1)); // build de test non optimisé : ~0,2 ms par texte en release
        let _ = fs::remove_file(sortie);
    }
}
