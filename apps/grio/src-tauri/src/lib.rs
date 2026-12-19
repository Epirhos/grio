//! Point d'entrée de Grio, partagé par l'ordinateur et le mobile.
//!
//! Règle de sécurité : aucune commande générique (lecture de fichier arbitraire,
//! exécution de commande). Chaque commande exposée au front sera étroite, typée
//! et déclarée dans `capabilities/`. Le jalon J1 n'en expose aucune.

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("Grio n'a pas pu démarrer");
}
