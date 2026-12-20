package app.grio

import android.app.Activity
import android.content.Context
import android.print.PrintAttributes
import android.print.PrintManager
import android.webkit.WebView
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.Plugin

@InvokeArg
class ArgsImpression {
  var titre: String? = null
}

/**
 * Export PDF sur Android (J22, ADR 0019) : une seule commande, qui confie la page déjà
 * préparée pour l'impression (CSS @media print) au service d'impression du système
 * (« Enregistrer en PDF »). Aucun accès aux fichiers, aucun réseau.
 */
@TauriPlugin
class ImpressionPlugin(private val activity: Activity) : Plugin(activity) {
  private var vue: WebView? = null

  override fun load(webView: WebView) {
    vue = webView
  }

  @Command
  fun imprimer(invoke: Invoke) {
    val args = invoke.parseArgs(ArgsImpression::class.java)
    val webView = vue ?: return invoke.reject("Vue indisponible")
    val nom = (args.titre ?: "Grio")
      .replace(Regex("[^\\p{L}\\p{N} ._-]"), " ")
      .replace(Regex("\\s+"), " ")
      .trim()
      .take(80)
      .ifEmpty { "Grio" }
    activity.runOnUiThread {
      val gestionnaire = activity.getSystemService(Context.PRINT_SERVICE) as PrintManager
      val attributs = PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build()
      gestionnaire.print(nom, webView.createPrintDocumentAdapter(nom), attributs)
      invoke.resolve()
    }
  }
}
