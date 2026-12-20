//! Point d'entrée de Grio, partagé par l'ordinateur et le mobile.
//!
//! Règle de sécurité : aucune commande générique (lecture de fichier arbitraire,
//! exécution de commande). Chaque commande est étroite, typée et accordée
//! explicitement dans `capabilities/principale.json`.

mod agenda;
mod coffre;
mod extension;
mod ia;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // Fichiers : seulement celui que l'élève choisit dans la boîte de dialogue (archive .grio, ADR 0009).
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            coffre::charger_coffre,
            coffre::enregistrer_etat,
            coffre::enregistrer_note,
            coffre::supprimer_note,
            coffre::sauvegarder_coffre,
            ia::journal_ia,
            ia::effacer_journal_ia,
            ia::infos_mcp,
            agenda::recuperer_ics,
            extension::installer_extension_ia,
            extension::montrer_extension_ia
        ])
        .run(tauri::generate_context!())
        .expect("Grio n'a pas pu démarrer");
}
