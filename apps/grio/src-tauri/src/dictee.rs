//! Dictée du système (J46, ADR 0043) — Windows seulement.
//!
//! Le bouton « Dicter » ouvre la saisie vocale de Windows (Windows + H) dans le champ qui a le focus.
//! Grio n'écoute rien et n'envoie aucun son : c'est la fonction de Windows, réglée par l'élève dans
//! son système. La commande ne fait qu'une chose : envoyer ce raccourci précis.

#[tauri::command]
pub fn dicter_systeme() -> Result<(), String> {
    #[cfg(windows)]
    {
        use windows::Win32::UI::Input::KeyboardAndMouse::{
            SendInput, INPUT, INPUT_0, INPUT_KEYBOARD, KEYBDINPUT, KEYBD_EVENT_FLAGS, KEYEVENTF_KEYUP, VIRTUAL_KEY, VK_H, VK_LWIN,
        };
        let touche = |vk: VIRTUAL_KEY, relache: bool| INPUT {
            r#type: INPUT_KEYBOARD,
            Anonymous: INPUT_0 { ki: KEYBDINPUT { wVk: vk, wScan: 0, dwFlags: if relache { KEYEVENTF_KEYUP } else { KEYBD_EVENT_FLAGS(0) }, time: 0, dwExtraInfo: 0 } },
        };
        let suite = [touche(VK_LWIN, false), touche(VK_H, false), touche(VK_H, true), touche(VK_LWIN, true)];
        let n = unsafe { SendInput(&suite, std::mem::size_of::<INPUT>() as i32) };
        if n as usize == suite.len() { Ok(()) } else { Err("La dictée de Windows n'a pas pu s'ouvrir. Appuie sur Windows + H.".into()) }
    }
    #[cfg(not(windows))]
    {
        Err("Dictée du système indisponible ici.".into())
    }
}
