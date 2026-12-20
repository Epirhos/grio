package app.grio

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import app.tauri.PermissionState
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.Permission
import app.tauri.annotation.PermissionCallback
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin

@InvokeArg
class ArgsEcoute {
  var silenceMs: Long = 8000
}

/**
 * Dictée sur le téléphone (J45, ADR 0042) : reconnaissance Android **sur l'appareil seulement**
 * (createOnDeviceSpeechRecognizer, Android 12+). Aucun audio n'est gardé ni envoyé par Grio ; seul le
 * texte revient au front, qui le montre en brouillon. Sans reconnaissance locale, « disponible » répond
 * non et Grio propose le micro du clavier. Micro demandé au premier usage, jamais en arrière-plan.
 */
@TauriPlugin(permissions = [Permission(strings = [Manifest.permission.RECORD_AUDIO], alias = "micro")])
class VoixPlugin(private val activity: Activity) : Plugin(activity) {
  private var reco: SpeechRecognizer? = null
  private var enCours: Invoke? = null
  private var silenceMs: Long = 8000

  private fun locale(): Boolean =
    Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && SpeechRecognizer.isOnDeviceRecognitionAvailable(activity)

  @Command
  fun disponible(invoke: Invoke) {
    val r = JSObject()
    r.put("appareil", locale())
    invoke.resolve(r)
  }

  @Command
  fun ecouter(invoke: Invoke) {
    if (!locale()) return invoke.reject("La dictée sur l'appareil n'est pas disponible. Utilise le micro du clavier.")
    if (enCours != null) return invoke.reject("Une dictée est déjà en cours.")
    silenceMs = invoke.parseArgs(ArgsEcoute::class.java).silenceMs.coerceIn(2000L, 15000L)
    if (getPermissionState("micro") != PermissionState.GRANTED) {
      requestPermissionForAlias("micro", invoke, "apresMicro")
      return
    }
    demarrer(invoke)
  }

  @PermissionCallback
  private fun apresMicro(invoke: Invoke) {
    if (getPermissionState("micro") == PermissionState.GRANTED) demarrer(invoke)
    else invoke.reject("Le micro est refusé. Tu peux l'autoriser dans les réglages d'Android.")
  }

  private fun demarrer(invoke: Invoke) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return invoke.reject("Android 12 ou plus est nécessaire.")
    enCours = invoke
    activity.runOnUiThread {
      val r = SpeechRecognizer.createOnDeviceSpeechRecognizer(activity)
      reco = r
      r.setRecognitionListener(object : RecognitionListener {
        override fun onReadyForSpeech(params: Bundle?) {}
        override fun onBeginningOfSpeech() {}
        override fun onRmsChanged(rmsdB: Float) {}
        override fun onBufferReceived(buffer: ByteArray?) {}
        override fun onEndOfSpeech() {}
        override fun onEvent(eventType: Int, params: Bundle?) {}
        override fun onPartialResults(partialResults: Bundle?) {
          val t = partialResults?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull() ?: return
          val p = JSObject()
          p.put("texte", t.take(2000))
          trigger("partiel", p)
        }
        override fun onResults(results: Bundle?) {
          val t = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull() ?: ""
          finir(t.take(2000), null)
        }
        override fun onError(error: Int) {
          when (error) {
            SpeechRecognizer.ERROR_NO_MATCH, SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> finir("", null)
            SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> finir(null, "Le micro est refusé.")
            SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED, SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE ->
              finir(null, "Le français n'est pas installé pour la dictée hors ligne (Réglages Android › Système › Langues › Reconnaissance vocale).")
            else -> finir(null, "La dictée s'est arrêtée.")
          }
        }
      })
      val intention = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
        putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
        putExtra(RecognizerIntent.EXTRA_LANGUAGE, "fr-FR")
        putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
        putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true)
        putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, silenceMs)
        putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, silenceMs)
        putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
      }
      r.startListening(intention)
    }
  }

  private fun finir(texte: String?, erreur: String?) {
    val i = enCours ?: return
    enCours = null
    activity.runOnUiThread { reco?.destroy(); reco = null }
    if (erreur != null) i.reject(erreur) else { val r = JSObject(); r.put("texte", texte ?: ""); i.resolve(r) }
  }

  @Command
  fun arreter(invoke: Invoke) {
    activity.runOnUiThread { reco?.stopListening() }
    invoke.resolve()
  }

  override fun onPause() {
    // L'écoute ne continue jamais en arrière-plan.
    if (enCours != null) activity.runOnUiThread { reco?.cancel(); finir("", null) }
  }
}
