//! Point d'entrée de Grio, partagé par l'ordinateur et le mobile.
//!
//! Règle de sécurité : aucune commande générique (lecture de fichier arbitraire,
//! exécution de commande). Chaque commande est étroite, typée et accordée
//! explicitement dans `capabilities/principale.json`.

mod agenda;
#[cfg(desktop)]
mod capture;
#[cfg(desktop)]
mod compagnon;
#[cfg(desktop)]
mod dictee;
#[cfg(desktop)]
mod sources;
mod coffre;
mod extension;
mod ia;
mod pieces;
mod documents;
mod sens;

macro_rules! commandes {
    ($($extra:path),*) => {
        tauri::generate_handler![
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
            extension::montrer_extension_ia,
            pieces::enregistrer_piece,
            pieces::lire_piece,
            pieces::ranger_pieces,
            pieces::reconnaitre_image,
            pieces::reconnaitre_texte,
            documents::enregistrer_document,
            documents::lire_document,
            documents::ranger_documents,
            sens::sens_etat,
            sens::sens_installer,
            sens::sens_annuler,
            sens::sens_supprimer,
            sens::sens_vecteurs
            $(, $extra)*
        ]
    };
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();

    // Ordinateur : une seule instance (« grio --capture » ouvre la capture, utile sous Wayland),
    // raccourci global, fenêtre de capture préchargée (ADR 0016).
    #[cfg(desktop)]
    let builder = builder
        .plugin(tauri_plugin_single_instance::init(|app, argv, _| {
            if argv.iter().any(|a| a == "--capture") { capture::montrer(app); } else { capture::ouvrir_principale(app); }
        }))
        .plugin(capture::plugin_raccourci())
        .setup(|app| {
            capture::creer_fenetre(app.handle())?;
            if std::env::args().any(|a| a == "--capture") { capture::montrer(app.handle()); }
            Ok(())
        })
        .on_window_event(|fenetre, ev| {
            // Fenêtre principale fermée sans « arrière-plan » : on quitte (la capture cachée ne retient pas l'app).
            // Compagnon (J45) : position retenue à chaque déplacement, écrite à la fermeture.
            if fenetre.label() == "compagnon" {
                match ev {
                    tauri::WindowEvent::Moved(p) => compagnon::deplace(p.x, p.y),
                    tauri::WindowEvent::Destroyed => compagnon::garder_position(tauri::Manager::app_handle(fenetre)),
                    _ => {}
                }
            }
            if fenetre.label() == "principale" && matches!(ev, tauri::WindowEvent::Destroyed)
                && !capture::ARRIERE_PLAN.load(std::sync::atomic::Ordering::SeqCst) {
                tauri::Manager::app_handle(fenetre).exit(0);
            }
        })
        .invoke_handler(commandes![
            capture::definir_raccourci_capture,
            capture::capture_soumettre,
            capture::cacher_capture,
            capture::captures_en_attente,
            capture::regler_arriere_plan,
            capture::fermer_principale,
            compagnon::compagnon_regler,
            compagnon::compagnon_taille,
            compagnon::compagnon_action,
            dictee::dicter_systeme,
            sources::sources_ouvrir,
            sources::sources_placer,
            sources::sources_visible,
            sources::sources_aller,
            sources::sources_naviguer,
            sources::sources_capturer,
            sources::sources_garder,
            sources::sources_pause,
            sources::sources_exception,
            sources::sources_fermer,
            sources::sources_navigateur,
            sources::sources_effacer_donnees,
            sources::sources_ouvrir_document,
            documents::ouvrir_document_systeme
        ]);

    #[cfg(mobile)]
    let builder = builder.invoke_handler(commandes![]);

    // Android : export PDF par le service d'impression du système (ADR 0019).
    #[cfg(target_os = "android")]
    let builder = builder.plugin(
        tauri::plugin::Builder::<tauri::Wry, ()>::new("impression")
            .setup(|_app, api| {
                api.register_android_plugin("app.grio", "ImpressionPlugin")?;
                Ok(())
            })
            .build(),
    );
    // Android : « Partager vers Grio », texte reçu d'une autre appli (ADR 0033).
    #[cfg(target_os = "android")]
    let builder = builder.plugin(
        tauri::plugin::Builder::<tauri::Wry, ()>::new("partage")
            .setup(|_app, api| {
                api.register_android_plugin("app.grio", "PartagePlugin")?;
                Ok(())
            })
            .build(),
    );
    // Android : dictée sur l'appareil, hors ligne (J45, ADR 0042).
    #[cfg(target_os = "android")]
    let builder = builder.plugin(
        tauri::plugin::Builder::<tauri::Wry, ()>::new("voix")
            .setup(|_app, api| {
                api.register_android_plugin("app.grio", "VoixPlugin")?;
                Ok(())
            })
            .build(),
    );
    // Android : lecture du texte des photos par ML Kit, sur le téléphone (ADR 0023).
    #[cfg(target_os = "android")]
    let builder = builder.plugin(
        tauri::plugin::Builder::<tauri::Wry, ()>::new("ocr")
            .setup(|_app, api| {
                api.register_android_plugin("app.grio", "OcrPlugin")?;
                Ok(())
            })
            .build(),
    );

    builder
        // Fichiers : seulement celui que l'élève choisit dans la boîte de dialogue (archive .grio, ADR 0009).
        // Rappels bienveillants (J21, ADR 0018) : programmés par l'appli, jamais plus de 2 par jour.
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .run(tauri::generate_context!())
        .expect("Grio n'a pas pu démarrer");
}
