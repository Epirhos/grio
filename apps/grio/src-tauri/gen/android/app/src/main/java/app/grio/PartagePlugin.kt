package app.grio

import android.app.Activity
import android.content.Intent
import android.webkit.WebView
import app.tauri.annotation.Command
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin

/**
 * « Partager vers Grio » (J36, ADR 0033) : reçoit du texte (ACTION_SEND, text/plain) d'une autre appli.
 * Lit seulement EXTRA_TEXT et EXTRA_SUBJECT, borne, garde le dernier partage en mémoire et le donne
 * une seule fois au front (commande « lire »). Aucun autre extra, aucun fichier, aucun réseau.
 */
@TauriPlugin
class PartagePlugin(private val activity: Activity) : Plugin(activity) {
  private var enAttente: Pair<String, String>? = null
  /** Tuile « Capturer » (J45) : ouvrir la saisie rapide, une fois. */
  private var capture = false

  override fun load(webView: WebView) {
    recevoir(activity.intent)
    // L'intent est consommé : une rotation ou un retour ne le relit pas.
    activity.intent = Intent(Intent.ACTION_MAIN)
  }

  override fun onNewIntent(intent: Intent) {
    recevoir(intent)
  }

  private fun recevoir(intent: Intent?) {
    if (intent?.action == TuileCapture.ACTION_CAPTURER) { capture = true; return }
    if (intent?.action != Intent.ACTION_SEND || intent.type?.startsWith("text/plain") != true) return
    val texte = intent.getCharSequenceExtra(Intent.EXTRA_TEXT)?.toString() ?: ""
    val sujet = intent.getStringExtra(Intent.EXTRA_SUBJECT) ?: ""
    if (texte.isBlank() && sujet.isBlank()) return
    // 20 000 caractères lus au plus (un de plus pour savoir s'il faut couper).
    enAttente = Pair(texte.take(20_001), sujet.take(300))
  }

  @Command
  fun lire(invoke: Invoke) {
    val p = enAttente
    enAttente = null
    val r = JSObject()
    if (capture) { r.put("capture", true); capture = false }
    if (p != null) {
      r.put("texte", p.first)
      r.put("sujet", p.second)
    }
    invoke.resolve(r)
  }
}
