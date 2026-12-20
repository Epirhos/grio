package app.grio

import android.app.PendingIntent
import android.content.Intent
import android.os.Build
import android.service.quicksettings.TileService

/**
 * Tuile des Réglages rapides « Capturer » (J45, ADR 0042) : ouvre Grio sur la saisie rapide.
 * Elle ne lit rien et n'envoie rien ; l'action est reçue par PartagePlugin.
 */
class TuileCapture : TileService() {
  override fun onClick() {
    super.onClick()
    val intention = Intent(this, MainActivity::class.java)
      .setAction(ACTION_CAPTURER)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      startActivityAndCollapse(PendingIntent.getActivity(this, 0, intention, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
    } else {
      @Suppress("DEPRECATION")
      startActivityAndCollapse(intention)
    }
  }

  companion object { const val ACTION_CAPTURER = "app.grio.CAPTURER" }
}
