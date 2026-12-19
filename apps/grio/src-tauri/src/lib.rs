//! Point d'entrée de Grio, partagé par l'ordinateur et le mobile.
//!
//! Règle de sécurité : aucune commande générique (lecture de fichier arbitraire,
//! exécution de commande). Chaque commande est étroite, typée et accordée
//! explicitement dans `capabilities/principale.json`.

mod coffre;
mod ia;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            coffre::charger_coffre,
            coffre::enregistrer_etat,
            coffre::enregistrer_note,
            coffre::supprimer_note,
            ia::journal_ia,
            ia::effacer_journal_ia,
            ia::infos_mcp
        ])
        .run(tauri::generate_context!())
        .expect("Grio n'a pas pu démarrer");
}
