fn main() {
    // Déclare les commandes de l'app : Tauri génère une permission par commande
    // (`allow-charger-coffre`…), à accorder explicitement dans `capabilities/`.
    // Plugin intégré « impression » (Android, ADR 0019) : une seule commande, une permission dédiée.
    tauri_build::try_build(tauri_build::Attributes::new()
        .plugin("impression", tauri_build::InlinedPlugin::new().commands(&["imprimer"]))
        .plugin("ocr", tauri_build::InlinedPlugin::new().commands(&["reconnaitre"]))
        .plugin("partage", tauri_build::InlinedPlugin::new().commands(&["lire"]))
        .plugin("voix", tauri_build::InlinedPlugin::new().commands(&["disponible", "ecouter", "arreter"]))
        .app_manifest(
        tauri_build::AppManifest::new().commands(&["charger_coffre", "enregistrer_etat", "enregistrer_note", "supprimer_note", "sauvegarder_coffre", "journal_ia", "effacer_journal_ia", "infos_mcp", "recuperer_ics", "installer_extension_ia", "montrer_extension_ia", "definir_raccourci_capture", "capture_soumettre", "cacher_capture", "captures_en_attente", "regler_arriere_plan", "fermer_principale", "compagnon_regler", "compagnon_taille", "compagnon_action", "dicter_systeme", "sources_ouvrir", "sources_placer", "sources_visible", "sources_aller", "sources_naviguer", "sources_capturer", "sources_garder", "sources_pause", "sources_exception", "sources_fermer", "sources_navigateur", "sources_effacer_donnees", "enregistrer_piece", "lire_piece", "ranger_pieces", "reconnaitre_texte", "reconnaitre_image", "enregistrer_document", "lire_document", "ranger_documents", "ouvrir_document_systeme", "sources_ouvrir_document", "sens_etat", "sens_installer", "sens_annuler", "sens_supprimer", "sens_vecteurs"]),
    ))
    .expect("échec du build Tauri");
}
