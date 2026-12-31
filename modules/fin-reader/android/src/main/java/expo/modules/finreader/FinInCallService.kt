package expo.modules.finreader

import android.app.Activity
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Person
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.graphics.drawable.Icon
import android.os.Build
import android.os.Bundle
import android.telecom.Call
import android.telecom.CallAudioState
import android.telecom.InCallService
import android.telecom.VideoProfile

// Android hands every call to this service while FinTrack is the default Phone app.
class FinInCallService : InCallService() {
  private val cb = object : Call.Callback() {
    override fun onStateChanged(call: Call, state: Int) { CallManager.changed(); CallNotifier.update(this@FinInCallService) }
    override fun onDetailsChanged(call: Call, details: Call.Details) { CallManager.changed() }
    override fun onChildrenChanged(call: Call, children: MutableList<Call>) { CallManager.changed() }
  }

  override fun onCallAdded(call: Call) {
    CallManager.service = this
    CallManager.calls.add(call)
    call.registerCallback(cb)
    CallManager.ended = null
    CallManager.changed()
    CallNotifier.update(this)
    // Every call opens the full call screen, a ringing one too: Android lets the Phone app's call service start it
    // from the background, also when FinTrack is closed or the phone is locked. The full-screen notification stays
    // as a second way in, and the banner's Answer/Decline still work if the screen could not be shown.
    CallActivity.open(this)
  }

  override fun onCallRemoved(call: Call) {
    call.unregisterCallback(cb)
    CallManager.calls.remove(call)
    if (call.parent == null) CallManager.recordEnded(this, call)
    CallManager.changed()
    CallNotifier.update(this)
  }

  @Deprecated("Still delivered on every supported Android version")
  override fun onCallAudioStateChanged(audioState: CallAudioState) {
    CallManager.audio = audioState
    CallManager.changed()
  }

  override fun onCreate() { super.onCreate(); CallManager.service = this }
  override fun onDestroy() { if (CallManager.service == this) CallManager.service = null; CallNotifier.cancel(this); super.onDestroy() }

  @Suppress("DEPRECATION")
  fun mute(on: Boolean) = setMuted(on)
  @Suppress("DEPRECATION")
  fun route(r: Int) = setAudioRoute(r)
}

object CallNotifier {
  private const val ID = 7731
  private const val RING = "fin_calls_ringing"
  private const val ONGOING = "fin_calls_ongoing"

  private fun channels(ctx: Context) {
    if (Build.VERSION.SDK_INT < 26) return
    val nm = ctx.getSystemService(NotificationManager::class.java)!!
    if (nm.getNotificationChannel(RING) == null) nm.createNotificationChannel(NotificationChannel(RING, "Incoming calls", NotificationManager.IMPORTANCE_HIGH).apply {
      setSound(null, null); enableVibration(false); lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    })
    if (nm.getNotificationChannel(ONGOING) == null) nm.createNotificationChannel(NotificationChannel(ONGOING, "Ongoing calls", NotificationManager.IMPORTANCE_LOW).apply {
      setSound(null, null); enableVibration(false); lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    })
  }

  private fun action(ctx: Context, what: String, code: Int): PendingIntent =
    PendingIntent.getBroadcast(ctx, code, Intent(ctx, CallActionReceiver::class.java).setAction(what), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)

  private fun screen(ctx: Context, code: Int): PendingIntent =
    PendingIntent.getActivity(ctx, code, CallActivity.intent(ctx), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)

  fun cancel(ctx: Context) { runCatching { ctx.getSystemService(NotificationManager::class.java)!!.cancel(ID) } }

  @Suppress("DEPRECATION")
  fun update(ctx: Context) {
    val nm = ctx.getSystemService(NotificationManager::class.java)!!
    val ringing = CallManager.ringing()
    val main = ringing ?: CallManager.primary()
    if (main == null) { cancel(ctx); return }
    channels(ctx)
    val who = CallerInfo.of(ctx, CallManager.numberOf(main))
    val tone = Ui.tone(who.tone)
    val avatar = Ui.avatar(ctx, who, Ui.dp(ctx, 96f), tone.blobs[0], Ui.WHITE)
    val small = Ui.iconId(ctx, "handset").takeIf { it != 0 } ?: ctx.applicationInfo.icon
    val sub = listOfNotNull(who.relation, who.role).joinToString(" · ").ifBlank { if (who.known) CallerInfo.pretty(who.number) else "Not in your contacts" }
    val b = (if (Build.VERSION.SDK_INT >= 26) Notification.Builder(ctx, if (ringing != null) RING else ONGOING) else Notification.Builder(ctx))
      .setSmallIcon(small)
      .setLargeIcon(avatar)
      .setContentTitle(who.title)
      .setContentText(if (ringing != null) "Incoming call · $sub" else sub)
      .setCategory(Notification.CATEGORY_CALL)
      .setOngoing(true)
      .setColor(tone.dot)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setContentIntent(screen(ctx, 1))
      .setFullScreenIntent(screen(ctx, 2), ringing != null)
    if (Build.VERSION.SDK_INT < 26) b.setPriority(if (ringing != null) Notification.PRIORITY_MAX else Notification.PRIORITY_LOW)
    val connected = main.details?.connectTimeMillis ?: 0L
    if (ringing == null && connected > 0) b.setWhen(connected).setUsesChronometer(true).setShowWhen(true)

    val decline = action(ctx, CallActionReceiver.DECLINE, 11)
    val answer = action(ctx, CallActionReceiver.ANSWER, 12)
    val hangup = action(ctx, CallActionReceiver.HANGUP, 13)
    var styled = false
    if (Build.VERSION.SDK_INT >= 31) {
      runCatching {
        val person = Person.Builder().setName(who.title).setIcon(Icon.createWithBitmap(avatar)).setImportant(true).build()
        b.setStyle(if (ringing != null) Notification.CallStyle.forIncomingCall(person, decline, answer) else Notification.CallStyle.forOngoingCall(person, hangup))
        nm.notify(ID, b.build())
        styled = true
      }
    }
    if (!styled) {
      if (Build.VERSION.SDK_INT >= 31) b.setStyle(null)
      if (ringing != null) {
        b.addAction(Notification.Action.Builder(null, "Decline", decline).build())
        b.addAction(Notification.Action.Builder(null, "Answer", answer).build())
      } else b.addAction(Notification.Action.Builder(null, "Hang up", hangup).build())
      runCatching { nm.notify(ID, b.build()) }
    }
  }
}

class CallActionReceiver : BroadcastReceiver() {
  companion object {
    const val ANSWER = "expo.modules.finreader.ANSWER"
    const val DECLINE = "expo.modules.finreader.DECLINE"
    const val HANGUP = "expo.modules.finreader.HANGUP"
  }

  override fun onReceive(ctx: Context, intent: Intent) {
    when (intent.action) {
      ANSWER -> CallManager.ringing()?.let { it.answer(VideoProfile.STATE_AUDIO_ONLY); CallActivity.open(ctx) }
      DECLINE -> CallManager.ringing()?.reject(false, null)
      HANGUP -> CallManager.primary()?.disconnect()
    }
  }
}

// Other apps' "dial this number" links open FinTrack's dial pad.
class DialerActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    val number = intent?.data?.schemeSpecificPart
    Pending.set(this, "Dialer", number)
    runCatching { Pending.openApp(this) }
    finish()
  }
}
