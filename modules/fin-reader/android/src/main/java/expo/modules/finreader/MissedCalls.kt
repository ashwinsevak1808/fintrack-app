package expo.modules.finreader

import android.app.Activity
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.telecom.TelecomManager
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Locale

// How a person looks in a call notification: the same initials colours as the Contacts app, the crumb line.
object NotifLook {
  private val LIGHT = intArrayOf(0xFFFFE2D6.toInt(), 0xFFC2410C.toInt(), 0xFFDCEAFF.toInt(), 0xFF1D4ED8.toInt(), 0xFFD8F5E6.toInt(), 0xFF15803D.toInt(),
    0xFFEEE2FF.toInt(), 0xFF7E22CE.toInt(), 0xFFFFF0C7.toInt(), 0xFFA16207.toInt(), 0xFFFFE0EC.toInt(), 0xFFBE185D.toInt(), 0xFFD7F3F5.toInt(), 0xFF0E7490.toInt())
  private val DARK = intArrayOf(0xFF3B2219.toInt(), 0xFFFDBA9B.toInt(), 0xFF1C2944.toInt(), 0xFF9CC1FF.toInt(), 0xFF163226.toInt(), 0xFF86E3B2.toInt(),
    0xFF2D2142.toInt(), 0xFFD7B8FF.toInt(), 0xFF3A2F12.toInt(), 0xFFF5D47A.toInt(), 0xFF3D1B2B.toInt(), 0xFFF9A8CC.toInt(), 0xFF123337.toInt(), 0xFF8BE3EC.toInt())

  // Same pick as the app: h = h * 31 + char, unsigned 32-bit, from 7.
  private fun pick(key: String): Int { var h = 7L; for (ch in key) h = (h * 31 + ch.code) and 0xFFFFFFFFL; return (h % 7).toInt() }

  fun avatar(ctx: Context, who: Caller): Bitmap {
    val pal = if (Ui.isLight(ctx)) LIGHT else DARK
    val i = pick(who.name?.takeIf { it.isNotBlank() } ?: "?")
    return Ui.avatar(ctx, who, Ui.dp(ctx, 96f), pal[i * 2], pal[i * 2 + 1])
  }

  fun line(who: Caller): String {
    val crumb = who.crumb
    return when {
      crumb.isNotEmpty() -> crumb.joinToString(" › ")
      who.relation != null -> listOfNotNull(who.relation, who.folder?.replace(" / ", " › ")).joinToString(" · ")
      who.known -> who.folder?.replace(" / ", " › ") ?: CallerInfo.pretty(who.number)
      else -> "Not in your contacts"
    }
  }

  // The notification is redrawn on every call change; read the call history once per caller.
  private var cached: Pair<String, String?>? = null
  fun historyCached(ctx: Context, number: String): String? {
    cached?.let { if (it.first == number) return it.second }
    return history(ctx, number).also { cached = number to it }
  }

  // "Last call yesterday · 6 this month", or null for someone new.
  fun history(ctx: Context, number: String): String? = runCatching {
    val s = CallStats.of(ctx, number)
    val last = s.all.firstOrNull() ?: return null
    val month = s.since(CallStats.startOfMonth()).size
    "Last call ${CallStats.whenText(last.date)}" + if (month > 0) " · $month this month" else ""
  }.getOrNull()
}

// Missed calls: one notification per person ("Kavita Joshi (3)"), grouped when there are several,
// cleared when you call back, pick up their next call, swipe it away or open Recents.
object MissedCalls {
  private const val P = "fintrack_missed"
  private const val CHANNEL = "fin_calls_missed"
  private const val GROUP = "fin_missed"
  private const val SUMMARY = 8800

  private fun idOf(d: String) = 8801 + (d.hashCode() and 0x7fff)
  private fun nm(ctx: Context) = ctx.getSystemService(NotificationManager::class.java)!!

  private fun load(ctx: Context): JSONArray = runCatching { JSONArray(ctx.getSharedPreferences(P, Context.MODE_PRIVATE).getString("list", "[]")) }.getOrDefault(JSONArray())
  private fun save(ctx: Context, a: JSONArray) = ctx.getSharedPreferences(P, Context.MODE_PRIVATE).edit().putString("list", a.toString()).apply()

  fun add(ctx: Context, number: String, at: Long, sim: String?) {
    val a = load(ctx)
    // The same missed call can arrive twice (from the call itself and from Android's missed-call notice).
    val d = CallerInfo.digits(number)
    for (i in 0 until a.length()) { val o = a.getJSONObject(i); if (CallerInfo.digits(o.optString("number")) == d && Math.abs(o.optLong("at") - at) < 90_000) return }
    a.put(JSONObject().put("number", number).put("at", at).put("sim", sim ?: ""))
    save(ctx, a)
    post(ctx)
  }

  fun count(ctx: Context) = load(ctx).length()

  // Without a number: clears all of them.
  fun clear(ctx: Context, number: String?) {
    val d = number?.let { CallerInfo.digits(it) }
    if (d != null && d.isEmpty()) return
    val a = load(ctx)
    val keep = JSONArray()
    var gone = false
    for (i in 0 until a.length()) { val o = a.getJSONObject(i); if (d == null || CallerInfo.digits(o.optString("number")) == d) gone = true else keep.put(o) }
    if (!gone) return
    save(ctx, keep)
    if (d != null) runCatching { nm(ctx).cancel(idOf(d)) }
    post(ctx)
    // Tell Android too, so its own missed-call count resets.
    if (keep.length() == 0) runCatching { (ctx.getSystemService(Context.TELECOM_SERVICE) as TelecomManager).cancelMissedCallsNotification() }
  }

  private fun channel(ctx: Context) {
    if (Build.VERSION.SDK_INT < 26) return
    if (nm(ctx).getNotificationChannel(CHANNEL) == null)
      nm(ctx).createNotificationChannel(NotificationChannel(CHANNEL, "Missed calls", NotificationManager.IMPORTANCE_DEFAULT).apply { lockscreenVisibility = Notification.VISIBILITY_PRIVATE })
  }

  private fun builder(ctx: Context): Notification.Builder = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(ctx, CHANNEL) else Notification.Builder(ctx)
  private fun flags() = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
  private fun broadcast(ctx: Context, what: String, number: String?, code: Int): PendingIntent =
    PendingIntent.getBroadcast(ctx, code, Intent(ctx, MissedActionReceiver::class.java).setAction(what).putExtra("number", number ?: ""), flags())
  private fun open(ctx: Context, screen: String, number: String?, code: Int): PendingIntent =
    PendingIntent.getActivity(ctx, code, Intent(ctx, NotifOpenActivity::class.java).putExtra("screen", screen).putExtra("number", number ?: "")
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), flags())

  private fun times(list: List<Long>): String {
    val f = SimpleDateFormat("h:mm a", Locale.ENGLISH)
    val t = list.sorted().takeLast(4).map { f.format(it).lowercase(Locale.ENGLISH) }
    return if (t.size == 1) t[0] else t.dropLast(1).joinToString(", ") + " and " + t.last()
  }

  fun post(ctx: Context) {
    val all = load(ctx)
    val nm = nm(ctx)
    if (all.length() == 0) {
      runCatching { nm.cancel(SUMMARY); nm.activeNotifications.filter { it.id in 8801..(8801 + 0x7fff) }.forEach { nm.cancel(it.id) } }
      return
    }
    channel(ctx)
    val small = Ui.iconId(ctx, "missed").takeIf { it != 0 } ?: ctx.applicationInfo.icon
    val byWho = LinkedHashMap<String, MutableList<JSONObject>>()
    for (i in 0 until all.length()) { val o = all.getJSONObject(i); byWho.getOrPut(CallerInfo.digits(o.optString("number")).ifEmpty { o.optString("number") }) { ArrayList() }.add(o) }
    val people = byWho.entries.sortedByDescending { e -> e.value.maxOf { it.optLong("at") } }
    val lines = ArrayList<String>()
    people.forEachIndexed { k, (d, list) ->
      val number = list.last().optString("number")
      val who = CallerInfo.of(ctx, number)
      val last = list.maxOf { it.optLong("at") }
      val n = list.size
      val title = who.title + if (n > 1) " ($n)" else ""
      val sim = list.last().optString("sim").takeIf { it.isNotBlank() }
      val detail = if (who.known) NotifLook.line(who) else listOfNotNull("Not in your contacts", sim).joinToString(" · ")
      val whenLine = times(list.map { it.optLong("at") }) + " · not called back"
      lines.add("$title  ·  ${SimpleDateFormat("h:mm a", Locale.ENGLISH).format(last).lowercase(Locale.ENGLISH)}")
      val code = idOf(d)
      val b = builder(ctx)
        .setSmallIcon(small)
        .setLargeIcon(NotifLook.avatar(ctx, who))
        .setContentTitle(title)
        .setContentText(detail)
        .setStyle(Notification.BigTextStyle().bigText("$detail\n$whenLine"))
        .setSubText(if (n > 1) "Missed calls" else "Missed call")
        .setWhen(last).setShowWhen(true)
        .setColor(0xFFE5484D.toInt())
        .setCategory(Notification.CATEGORY_MISSED_CALL)
        .setAutoCancel(true)
        .setGroup(GROUP)
        .setContentIntent(open(ctx, "Contact", number, code))
        .setDeleteIntent(broadcast(ctx, MissedActionReceiver.DISMISS, number, code + 1))
        .addAction(Notification.Action.Builder(null, "Call back", broadcast(ctx, MissedActionReceiver.CALL, number, code + 2)).build())
      if (who.known) b.addAction(Notification.Action.Builder(null, "Message", PendingIntent.getActivity(ctx, code + 3, Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:" + number)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), flags())).build())
      else {
        b.addAction(Notification.Action.Builder(null, "Save", open(ctx, "ContactEdit", number, code + 4)).build())
        b.addAction(Notification.Action.Builder(null, "Block", broadcast(ctx, MissedActionReceiver.BLOCK, number, code + 5)).build())
      }
      // Quiet for older entries; only the newest one makes a sound.
      if (k > 0) b.setOnlyAlertOnce(true)
      runCatching { nm.notify(code, b.build()) }
    }
    // Remove notifications of people no longer in the list.
    runCatching { nm.activeNotifications.filter { it.id in 8801..(8801 + 0x7fff) && it.id !in people.map { p -> idOf(p.key) } }.forEach { nm.cancel(it.id) } }
    if (people.size > 1) {
      val total = all.length()
      val sum = builder(ctx)
        .setSmallIcon(small)
        .setContentTitle("$total missed calls")
        .setContentText("from ${people.size} people")
        .setStyle(Notification.InboxStyle().also { st -> lines.take(5).forEach { st.addLine(it) } }.setSummaryText("from ${people.size} people"))
        .setColor(0xFFE5484D.toInt())
        .setCategory(Notification.CATEGORY_MISSED_CALL)
        .setGroup(GROUP).setGroupSummary(true)
        .setAutoCancel(true)
        .setOnlyAlertOnce(true)
        .setContentIntent(open(ctx, "Recents", null, SUMMARY))
        .setDeleteIntent(broadcast(ctx, MissedActionReceiver.DISMISS, null, SUMMARY + 1))
      runCatching { nm.notify(SUMMARY, sum.build()) }
    } else runCatching { nm.cancel(SUMMARY) }
  }
}

class MissedActionReceiver : BroadcastReceiver() {
  companion object {
    const val CALL = "expo.modules.finreader.MISSED_CALL"
    const val BLOCK = "expo.modules.finreader.MISSED_BLOCK"
    const val DISMISS = "expo.modules.finreader.MISSED_DISMISS"
  }
  override fun onReceive(ctx: Context, intent: Intent) {
    val number = intent.getStringExtra("number")?.takeIf { it.isNotBlank() }
    when (intent.action) {
      CALL -> if (number != null) { MissedCalls.clear(ctx, number); PhoneApp.place(ctx, number, null) }
      BLOCK -> if (number != null) { PhoneApp.block(ctx, number); MissedCalls.clear(ctx, number) }
      DISMISS -> MissedCalls.clear(ctx, number)
    }
  }
}

// Android asks the Phone app to show its missed calls (also after a restart). FinTrack shows its own,
// so the phone's plain one does not appear twice.
class TelecomMissedReceiver : BroadcastReceiver() {
  override fun onReceive(ctx: Context, intent: Intent) {
    if (intent.action != TelecomManager.ACTION_SHOW_MISSED_CALLS_NOTIFICATION) return
    val count = intent.getIntExtra(TelecomManager.EXTRA_NOTIFICATION_COUNT, 0)
    val number = intent.getStringExtra(TelecomManager.EXTRA_NOTIFICATION_PHONE_NUMBER)
    when {
      count == 0 -> MissedCalls.clear(ctx, null)
      !number.isNullOrBlank() && real(ctx, number) -> MissedCalls.add(ctx, number, System.currentTimeMillis(), null)
      else -> MissedCalls.post(ctx)
    }
  }

  // Only trust the number when the phone's call history shows that missed call (other apps can send this too).
  private fun real(ctx: Context, number: String): Boolean {
    if (ctx.checkSelfPermission(android.Manifest.permission.READ_CALL_LOG) != android.content.pm.PackageManager.PERMISSION_GRANTED) return true
    return runCatching {
      ctx.contentResolver.query(android.provider.CallLog.Calls.CONTENT_URI, arrayOf(android.provider.CallLog.Calls.NUMBER, android.provider.CallLog.Calls.DATE),
        "${android.provider.CallLog.Calls.TYPE}=? AND ${android.provider.CallLog.Calls.DATE}>?",
        arrayOf(android.provider.CallLog.Calls.MISSED_TYPE.toString(), (System.currentTimeMillis() - 10 * 60_000).toString()), null)?.use { c ->
        var ok = false
        while (c.moveToNext()) if (CallerInfo.digits(c.getString(0) ?: "") == CallerInfo.digits(number)) ok = true
        ok
      } ?: false
    }.getOrDefault(false)
  }
}

// Opens a FinTrack screen from a notification: the contact, Save, or Recents.
class NotifOpenActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    val screen = intent?.getStringExtra("screen") ?: "Recents"
    val number = intent?.getStringExtra("number")
    if (screen == "Recents") MissedCalls.clear(this, null) else if (!number.isNullOrBlank()) MissedCalls.clear(this, number)
    Pending.set(this, screen, number)
    runCatching { Pending.openApp(this) }
    finish()
  }
}
