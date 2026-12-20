//! Abonnement à un emploi du temps (J15) : récupère un calendrier iCal par son lien.
//!
//! Commande étroite, pas de client HTTP générique exposé au front :
//! https seulement, pas d'identifiants dans l'URL, jamais d'hôte local ou privé
//! (vérifié après résolution DNS et à chaque redirection), 15 s, 5 Mo, contenu iCal.

use std::net::{IpAddr, ToSocketAddrs};
use std::time::Duration;
use tauri::Url;
use ureq::config::Config;
use ureq::http::Uri;
use ureq::unversioned::resolver::{DefaultResolver, ResolvedSocketAddrs, Resolver};
use ureq::unversioned::transport::{DefaultConnector, NextTimeout};

/// Résolveur qui ne rend que des adresses publiques : la connexion se fait sur
/// l'adresse vérifiée elle-même (pas de seconde résolution, donc pas de DNS rebinding).
#[derive(Debug, Default)]
struct ResolveurPublic(DefaultResolver);

impl Resolver for ResolveurPublic {
    fn resolve(&self, uri: &Uri, config: &Config, timeout: NextTimeout) -> Result<ResolvedSocketAddrs, ureq::Error> {
        let toutes = self.0.resolve(uri, config, timeout)?;
        // Une seule adresse privée suffit à refuser l'hôte.
        if toutes.iter().any(|a| !ip_publique(a.ip())) { return Err(ureq::Error::HostNotFound); }
        Ok(toutes)
    }
}

const TAILLE_MAX: u64 = 5 * 1024 * 1024;
const REDIRECTIONS_MAX: usize = 3;

/// Adresse joignable sur Internet ? (refuse boucle locale, réseaux privés, liens locaux, etc.)
fn ip_publique(ip: IpAddr) -> bool {
    match ip {
        IpAddr::V4(v) => {
            let o = v.octets();
            !(v.is_loopback() || v.is_private() || v.is_link_local() || v.is_unspecified() || v.is_broadcast()
                || v.is_documentation() || o[0] == 0 || (o[0] == 100 && (o[1] & 0xc0) == 64) /* 100.64/10 */
                || o[0] >= 224 /* multidiffusion et réservé */)
        }
        IpAddr::V6(v) => {
            let s = v.segments();
            if let Some(v4) = v.to_ipv4_mapped() { return ip_publique(IpAddr::V4(v4)); }
            !(v.is_loopback() || v.is_unspecified() || (s[0] & 0xfe00) == 0xfc00 /* fc00::/7 */
                || (s[0] & 0xffc0) == 0xfe80 /* fe80::/10 */ || (s[0] & 0xff00) == 0xff00)
        }
    }
}

/// Valide et normalise un lien d'abonnement (webcal:// devient https://).
pub fn valider_url(brut: &str) -> Result<Url, String> {
    let brut = brut.trim();
    let brut = if let Some(reste) = brut.strip_prefix("webcal://").or_else(|| brut.strip_prefix("webcals://")) { format!("https://{reste}") } else { brut.to_string() };
    let url = Url::parse(&brut).map_err(|_| "Ce n'est pas un lien valide.".to_string())?;
    if url.scheme() != "https" { return Err("Seuls les liens sécurisés (https ou webcal) sont acceptés.".into()); }
    if !url.username().is_empty() || url.password().is_some() { return Err("Le lien ne doit pas contenir d'identifiant ni de mot de passe.".into()); }
    let hote = url.host_str().ok_or("Lien sans adresse de serveur.")?;
    if hote.eq_ignore_ascii_case("localhost") || hote.ends_with(".localhost") || hote.ends_with(".local") { return Err("Adresse locale refusée.".into()); }
    if brut.len() > 2048 { return Err("Lien trop long.".into()); }
    Ok(url)
}

/// Toutes les adresses du serveur doivent être publiques (pas de rebond vers le réseau local).
fn verifier_hote(url: &Url) -> Result<(), String> {
    let hote = url.host_str().ok_or("Lien sans adresse de serveur.")?;
    let port = url.port_or_known_default().unwrap_or(443);
    let adresses: Vec<_> = (hote.trim_matches(|c| c == '[' || c == ']'), port).to_socket_addrs()
        .map_err(|_| "Serveur introuvable (pas de connexion ?).".to_string())?.collect();
    if adresses.is_empty() { return Err("Serveur introuvable.".into()); }
    if adresses.iter().any(|a| !ip_publique(a.ip())) { return Err("Adresse locale ou privée refusée.".into()); }
    Ok(())
}

fn recuperer(lien: &str) -> Result<String, String> {
    let config = ureq::Agent::config_builder()
        .timeout_global(Some(Duration::from_secs(15)))
        .max_redirects(0) // suivies à la main : chaque étape est revérifiée
        .https_only(true)
        .http_status_as_error(false)
        .proxy(None) // un mandataire résoudrait à notre place : contrôle des adresses impossible
        .user_agent("Grio (calendrier)")
        .build();
    let agent = ureq::Agent::with_parts(config, DefaultConnector::default(), ResolveurPublic::default());
    let mut url = valider_url(lien)?;
    for _ in 0..=REDIRECTIONS_MAX {
        verifier_hote(&url)?;
        let mut rep = agent.get(url.as_str()).header("Accept", "text/calendar, text/plain").call()
            .map_err(|e| match e {
                ureq::Error::Timeout(_) => "Le serveur ne répond pas (15 s).".to_string(),
                ureq::Error::HostNotFound => "Serveur introuvable, ou adresse locale refusée.".to_string(),
                _ => "Connexion impossible (pas de réseau ?).".to_string(),
            })?;
        let statut = rep.status().as_u16();
        if (300..400).contains(&statut) {
            let cible = rep.headers().get("location").and_then(|v| v.to_str().ok()).ok_or("Redirection invalide.")?;
            let suivante = url.join(cible).map_err(|_| "Redirection invalide.".to_string())?;
            url = valider_url(suivante.as_str())?;
            continue;
        }
        if statut == 401 || statut == 403 { return Err("Accès refusé : le lien a peut-être expiré. Recopie-le depuis ton ENT.".into()); }
        if statut == 404 || statut == 410 { return Err("Calendrier introuvable : le lien a peut-être changé.".into()); }
        if !(200..300).contains(&statut) { return Err(format!("Le serveur a répondu {statut}.")); }
        let texte = rep.body_mut().with_config().limit(TAILLE_MAX).read_to_string()
            .map_err(|_| "Calendrier trop volumineux (5 Mo maximum) ou illisible.".to_string())?;
        if !texte.trim_start_matches('\u{feff}').trim_start().starts_with("BEGIN:VCALENDAR") {
            return Err("Ce lien ne mène pas à un calendrier iCal.".into());
        }
        return Ok(texte);
    }
    Err("Trop de redirections.".into())
}

/// Récupère le calendrier ; le lien n'est jamais journalisé.
#[tauri::command]
pub async fn recuperer_ics(url: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || recuperer(&url)).await.map_err(|_| "Erreur interne.".to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn liens_acceptes_et_refuses() {
        assert_eq!(valider_url("webcal://edt.univ.fr/cal.ics?k=abc").unwrap().as_str(), "https://edt.univ.fr/cal.ics?k=abc");
        assert!(valider_url("https://calendar.google.com/calendar/ical/x/private-y/basic.ics").is_ok());
        for mauvais in ["http://edt.fr/a.ics", "file:///etc/passwd", "https://moi:secret@edt.fr/a.ics", "https://localhost/a", "https://imprimante.local/a", "ftp://x/y", "pas un lien"] {
            assert!(valider_url(mauvais).is_err(), "{mauvais}");
        }
    }

    #[test]
    fn adresses_privees_refusees() {
        for ip in ["127.0.0.1", "10.0.0.8", "172.20.1.1", "192.168.1.10", "169.254.169.254", "100.64.0.1", "0.0.0.0", "::1", "fd00::1", "fe80::1", "::ffff:192.168.0.1"] {
            assert!(!ip_publique(ip.parse().unwrap()), "{ip}");
        }
        for ip in ["8.8.8.8", "193.51.24.1", "2a00:1450:4007:80b::200e"] {
            assert!(ip_publique(ip.parse().unwrap()), "{ip}");
        }
    }

    #[test]
    fn hote_prive_par_ip_litterale() {
        let u = valider_url("https://192.168.1.1/cal.ics").unwrap();
        assert!(verifier_hote(&u).is_err());
        let u = valider_url("https://[::1]/cal.ics").unwrap();
        assert!(verifier_hote(&u).is_err());
    }
}
