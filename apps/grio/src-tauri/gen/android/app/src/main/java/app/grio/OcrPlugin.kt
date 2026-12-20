package app.grio

import android.app.Activity
import android.graphics.BitmapFactory
import android.util.Base64
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions

@InvokeArg
class ArgsOcr {
  var image: String? = null
}

/**
 * Lecture du texte d'une photo du tableau (J26, ADR 0023) : ML Kit avec son modèle embarqué,
 * sur le téléphone, sans réseau. Une seule commande ; l'image (JPEG déjà ré-encodé par Grio) est bornée.
 */
@TauriPlugin
class OcrPlugin(private val activity: Activity) : Plugin(activity) {
  @Command
  fun reconnaitre(invoke: Invoke) {
    val args = invoke.parseArgs(ArgsOcr::class.java)
    val b64 = args.image ?: return invoke.reject("image manquante")
    if (b64.length > 12_000_000) return invoke.reject("image trop lourde")
    val octets = try { Base64.decode(b64, Base64.DEFAULT) } catch (e: IllegalArgumentException) { return invoke.reject("image invalide") }
    val bornes = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeByteArray(octets, 0, octets.size, bornes)
    if (bornes.outWidth <= 0 || bornes.outHeight <= 0 || bornes.outWidth > 4096 || bornes.outHeight > 4096) return invoke.reject("image invalide")
    val image = BitmapFactory.decodeByteArray(octets, 0, octets.size) ?: return invoke.reject("image invalide")
    TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
      .process(InputImage.fromBitmap(image, 0))
      .addOnSuccessListener { r ->
        val lignes = r.textBlocks.flatMap { b -> b.lines.map { it.text } }
        val ret = JSObject()
        ret.put("texte", lignes.joinToString("\n"))
        invoke.resolve(ret)
      }
      .addOnFailureListener { invoke.reject("la reconnaissance a échoué") }
  }
}
