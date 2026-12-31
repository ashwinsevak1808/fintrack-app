package expo.modules.finreader

import android.content.Context
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.BitmapShader
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.RadialGradient
import android.graphics.Shader
import android.graphics.Typeface
import android.graphics.drawable.Drawable
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.provider.CallLog
import android.provider.ContactsContract
import android.telecom.Call
import android.telecom.CallAudioState
import android.telecom.PhoneAccountHandle
import android.telecom.TelecomManager
import android.view.View
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale
import kotlin.random.Random

// Everything the call screens share: the live calls, who is calling, and the look.
object CallManager {
  var service: FinInCallService? = null
  val calls = mutableListOf<Call>()
  private val listeners = mutableSetOf<() -> Unit>()
  var audio: CallAudioState? = null
  var ended: Ended? = null

  class Ended(val number: String, val connectedAt: Long, val endedAt: Long, val incoming: Boolean, val missed: Boolean, val sim: String?)

  fun listen(f: () -> Unit) { listeners.add(f) }
  fun unlisten(f: () -> Unit) { listeners.remove(f) }
  fun changed() { listeners.toList().forEach { runCatching { it() } } }

  @Suppress("DEPRECATION")
  fun stateOf(c: Call): Int = if (Build.VERSION.SDK_INT >= 31) c.details.state else c.state

  fun numberOf(c: Call): String = c.details?.handle?.schemeSpecificPart ?: ""

  fun incoming(c: Call): Boolean =
    if (Build.VERSION.SDK_INT >= 29) c.details.callDirection == Call.Details.DIRECTION_INCOMING
    else stateOf(c) == Call.STATE_RINGING

  fun ringing(): Call? = calls.firstOrNull { stateOf(it) == Call.STATE_RINGING }

  // The call shown big: the one talking or dialling, else one on hold, else one ringing.
  fun primary(): Call? {
    val live = calls.filter { stateOf(it) != Call.STATE_DISCONNECTED }
    return live.firstOrNull { val s = stateOf(it); s == Call.STATE_ACTIVE || s == Call.STATE_DIALING || s == Call.STATE_CONNECTING || s == Call.STATE_SELECT_PHONE_ACCOUNT }
      ?: live.firstOrNull { stateOf(it) == Call.STATE_HOLDING }
      ?: live.firstOrNull()
  }

  fun others(main: Call?): List<Call> = calls.filter { it != main && stateOf(it) != Call.STATE_DISCONNECTED && it.parent == null }

  fun recordEnded(ctx: Context, c: Call) {
    val connected = c.details?.connectTimeMillis ?: 0L
    ended = Ended(numberOf(c), connected, System.currentTimeMillis(), incoming(c), connected <= 0L && incoming(c), CallerInfo.simLabel(ctx, c.details?.accountHandle))
  }
}

/* ---------------- who is calling ---------------- */

class Caller(
  val number: String, val name: String?, val photo: String?, val label: String?,
  val folders: List<String>, val relation: String?, val company: String?, val job: String?,
  val nickname: String?, val note: String?, val starred: Boolean, val tone: String, val known: Boolean,
) {
  val title get() = name?.takeIf { it.isNotBlank() } ?: CallerInfo.pretty(number).ifBlank { "Private number" }
  // "HOD Computer Science · Chandrabhan Sharma College"
  val role: String? get() = listOfNotNull(job, company).joinToString(" · ").ifBlank { null }
  // The one label that best says who this is: Family before Work, Education, Friends…
  val folder: String? get() = folders.minByOrNull { f -> CallerInfo.ORDER.indexOf(f.substringBefore(" / ").lowercase()).let { if (it < 0) 99 else it } * 10 - f.count { it == '/' } }
  val folderLeaf get() = folder?.substringAfterLast(" / ")
  val folderParent get() = folder?.takeIf { it.contains(" / ") }?.substringBeforeLast(" / ")
  val tag get() = relation ?: folderLeaf ?: if (known) "Contact" else "Not in contacts"
  // Next to the tag: the folder when the tag is the relation, else the parent folder.
  val tagSide get() = if (relation != null) folder?.replace(" / ", " › ") else folderParent?.replace(" / ", " › ")
  // "Work › Idealake › Designer": the folder that holds the company (or Work), then company and designation.
  val crumb: List<String> get() {
    if (company == null && job == null) return emptyList()
    val co = company?.lowercase()
    val f = folders.firstOrNull { p -> co != null && p.split(" / ").any { it.lowercase() == co } }
      ?: folders.firstOrNull { it.substringBefore(" / ").lowercase() == "work" }
    val parts = (f?.split(" / ") ?: emptyList()).toMutableList()
    if (company != null && parts.none { it.equals(company, true) }) parts += company
    if (job != null) parts += job
    return parts
  }
  val noteLine get() = note?.lineSequence()?.map { it.trim() }?.firstOrNull { it.isNotEmpty() }
}

object CallerInfo {
  val ORDER = listOf("family", "work", "education", "friends", "gym", "general")
  fun digits(n: String) = n.filter { it.isDigit() }.takeLast(10)

  fun pretty(n: String): String {
    val d = n.filter { it.isDigit() || it == '+' }
    if (d.length == 13 && d.startsWith("+91")) return "+91 ${d.substring(3, 8)} ${d.substring(8)}"
    if (d.length == 10) return "${d.substring(0, 5)} ${d.substring(5)}"
    return n
  }

  fun toneOf(folders: List<String>, known: Boolean): String {
    if (!known) return "grey"
    val tops = folders.map { it.substringBefore(" / ").lowercase() }.toSet()
    return when {
      "family" in tops -> "warm"
      "work" in tops -> "blue"
      "education" in tops || "gym" in tops -> "green"
      else -> "violet"
    }
  }

  fun of(ctx: Context, number: String): Caller {
    var name: String? = null; var photo: String? = null; var label: String? = null; var contactId: Long = -1
    if (number.isNotBlank() && ctx.checkSelfPermission(android.Manifest.permission.READ_CONTACTS) == PackageManager.PERMISSION_GRANTED) {
      runCatching {
        val uri = Uri.withAppendedPath(ContactsContract.PhoneLookup.CONTENT_FILTER_URI, Uri.encode(number))
        ctx.contentResolver.query(uri, arrayOf(ContactsContract.PhoneLookup.DISPLAY_NAME, ContactsContract.PhoneLookup.PHOTO_URI, ContactsContract.PhoneLookup.TYPE, ContactsContract.PhoneLookup.LABEL, ContactsContract.PhoneLookup._ID), null, null, null)?.use { c ->
          if (c.moveToFirst()) {
            name = c.getString(0); photo = c.getString(1)
            label = ContactsContract.CommonDataKinds.Phone.getTypeLabel(ctx.resources, c.getInt(2), c.getString(3)).toString()
            contactId = c.getLong(4)
          }
        }
      }
    }
    val one = if (contactId >= 0) runCatching { ContactBook.one(ctx, contactId) }.getOrNull() else null
    val i = one?.info
    val known = name != null
    val folders = one?.folders.orEmpty()
    if (i?.displayMine == true) name = i.display ?: name
    return Caller(number, name, photo, label, folders, i?.relation, i?.company, i?.title, i?.nickname, i?.note, one?.starred == true, toneOf(folders, known), known)
  }

  fun simLabel(ctx: Context, handle: PhoneAccountHandle?): String? {
    if (handle == null) return null
    return runCatching {
      val tm = ctx.getSystemService(Context.TELECOM_SERVICE) as TelecomManager
      val all = tm.callCapablePhoneAccounts
      val label = tm.getPhoneAccount(handle)?.label?.toString()?.ifBlank { null }
      if (all.size < 2) label else "${label ?: "SIM"} · SIM ${all.indexOf(handle) + 1}"
    }.getOrNull()
  }
}

/* ---------------- calls with one person, from the phone's call history ---------------- */

class CallStats(val all: List<Entry>) {
  class Entry(val date: Long, val duration: Long, val type: Int) {
    val missed get() = type == CallLog.Calls.MISSED_TYPE || type == CallLog.Calls.REJECTED_TYPE
    val incoming get() = type == CallLog.Calls.INCOMING_TYPE || type == CallLog.Calls.ANSWERED_EXTERNALLY_TYPE
    val outgoing get() = type == CallLog.Calls.OUTGOING_TYPE
  }

  fun since(t: Long) = all.filter { it.date >= t }

  companion object {
    fun startOfMonth(back: Int = 0): Long = Calendar.getInstance().apply {
      add(Calendar.MONTH, -back); set(Calendar.DAY_OF_MONTH, 1); set(Calendar.HOUR_OF_DAY, 0); set(Calendar.MINUTE, 0); set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0)
    }.timeInMillis

    fun of(ctx: Context, number: String): CallStats {
      val d = CallerInfo.digits(number)
      if (d.length < 6 || ctx.checkSelfPermission(android.Manifest.permission.READ_CALL_LOG) != PackageManager.PERMISSION_GRANTED) return CallStats(emptyList())
      val out = ArrayList<Entry>()
      runCatching {
        ctx.contentResolver.query(CallLog.Calls.CONTENT_URI, arrayOf(CallLog.Calls.NUMBER, CallLog.Calls.DATE, CallLog.Calls.DURATION, CallLog.Calls.TYPE),
          "${CallLog.Calls.DATE}>=? AND ${CallLog.Calls.NUMBER} LIKE ?", arrayOf(startOfMonth(12).toString(), "%" + d.takeLast(7)), "${CallLog.Calls.DATE} DESC")?.use { c ->
          while (c.moveToNext()) if (CallerInfo.digits(c.getString(0) ?: "") == d) out.add(Entry(c.getLong(1), c.getLong(2), c.getInt(3)))
        }
      }
      return CallStats(out)
    }

    fun whenText(t: Long): String {
      val now = Calendar.getInstance(); val c = Calendar.getInstance().apply { timeInMillis = t }
      val time = SimpleDateFormat("h:mm a", Locale.ENGLISH).format(c.time).lowercase(Locale.ENGLISH)
      val days = ((startOfDay(now) - startOfDay(c)) / 86_400_000L).toInt()
      return when {
        days == 0 -> "today, $time"
        days == 1 -> "yesterday, $time"
        days < 7 -> SimpleDateFormat("EEE", Locale.ENGLISH).format(c.time) + ", $time"
        else -> SimpleDateFormat("d MMM", Locale.ENGLISH).format(c.time)
      }
    }
    private fun startOfDay(c: Calendar) = (c.clone() as Calendar).apply { set(Calendar.HOUR_OF_DAY, 0); set(Calendar.MINUTE, 0); set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0) }.timeInMillis

    fun minutes(sec: Long): String { val m = (sec + 30) / 60; return if (m >= 60) "${m / 60} h ${m % 60} min" else "$m min" }
  }
}

/* ---------------- notes typed after a call, picked up by FinTrack ---------------- */

object Pending {
  private const val P = "fintrack_pending"
  fun set(ctx: Context, screen: String, number: String?) {
    ctx.getSharedPreferences(P, Context.MODE_PRIVATE).edit().putString("open", JSONObject().put("screen", screen).put("number", number ?: "").put("at", System.currentTimeMillis()).toString()).apply()
  }
  fun take(ctx: Context): String? {
    val sp = ctx.getSharedPreferences(P, Context.MODE_PRIVATE)
    val v = sp.getString("open", null) ?: return null
    sp.edit().remove("open").apply()
    return runCatching { if (System.currentTimeMillis() - JSONObject(v).optLong("at") < 10 * 60_000) v else null }.getOrNull()
  }
  fun addNote(ctx: Context, number: String, text: String) {
    val sp = ctx.getSharedPreferences(P, Context.MODE_PRIVATE)
    val a = runCatching { JSONArray(sp.getString("notes", "[]")) }.getOrDefault(JSONArray())
    a.put(JSONObject().put("number", number).put("text", text).put("at", System.currentTimeMillis()))
    sp.edit().putString("notes", a.toString()).apply()
  }
  fun takeNotes(ctx: Context): String {
    val sp = ctx.getSharedPreferences(P, Context.MODE_PRIVATE)
    val v = sp.getString("notes", "[]") ?: "[]"
    sp.edit().remove("notes").apply()
    return v
  }
  fun openApp(ctx: Context) {
    val i = ctx.packageManager.getLaunchIntentForPackage(ctx.packageName) ?: return
    i.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK or android.content.Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED)
    ctx.startActivity(i)
  }
}

/* ---------------- look ---------------- */

// Colours by folder: Family warm, Company blue, Needs green, other people violet, unknown numbers grey.
class Tone(val base: Int, val blobs: IntArray, val dot: Int, val bar: IntArray, val ink: Int)

object Ui {
  // Light when the phone is in light mode: text turns dark ink and the colours turn pastel.
  @Volatile var light = false
  const val PURE = Color.WHITE
  private const val DARK_INK = 0xFF16121F.toInt()
  val WHITE: Int get() = if (light) DARK_INK else Color.WHITE
  const val RED = 0xFFFF453A.toInt()
  const val GREEN = 0xFF30D158.toInt()
  fun white(a: Float) = if (light) Color.argb((a * 255).toInt(), 0x16, 0x12, 0x1F) else Color.argb((a * 255).toInt(), 255, 255, 255)
  fun isLight(ctx: Context) = (ctx.resources.configuration.uiMode and android.content.res.Configuration.UI_MODE_NIGHT_MASK) == android.content.res.Configuration.UI_MODE_NIGHT_NO

  val TONES = mapOf(
    "warm" to Tone(0xFF3B0A2A.toInt(), intArrayOf(0xFFFF7A45.toInt(), 0xFFE8366F.toInt(), 0xFF7B2CBF.toInt(), 0xFF1A0633.toInt()), 0xFFF97316.toInt(), intArrayOf(0xFFFFB38A.toInt(), 0xFFE8366F.toInt()), 0xFF2A0B3D.toInt()),
    "blue" to Tone(0xFF04102B.toInt(), intArrayOf(0xFF2563EB.toInt(), 0xFF06B6D4.toInt(), 0xFF4F46E5.toInt(), 0xFF020617.toInt()), 0xFF38BDF8.toInt(), intArrayOf(0xFF7DD3FC.toInt(), 0xFF2563EB.toInt()), 0xFF0B1B4D.toInt()),
    "green" to Tone(0xFF022C22.toInt(), intArrayOf(0xFF10B981.toInt(), 0xFF84CC16.toInt(), 0xFF0EA5E9.toInt(), 0xFF011A14.toInt()), 0xFF34D399.toInt(), intArrayOf(0xFFA7F3D0.toInt(), 0xFF10B981.toInt()), 0xFF053B2E.toInt()),
    "violet" to Tone(0xFF1E0B3B.toInt(), intArrayOf(0xFF8B5CF6.toInt(), 0xFFEC4899.toInt(), 0xFF3B82F6.toInt(), 0xFF0B0420.toInt()), 0xFFA78BFA.toInt(), intArrayOf(0xFFC4B5FD.toInt(), 0xFF8B5CF6.toInt()), 0xFF2A1260.toInt()),
    "grey" to Tone(0xFF111318.toInt(), intArrayOf(0xFF475569.toInt(), 0xFF334155.toInt(), 0xFF1E293B.toInt(), 0xFF0B0D12.toInt()), 0xFFA1A1AA.toInt(), intArrayOf(0xFFCBD5E1.toInt(), 0xFF64748B.toInt()), 0xFF1E293B.toInt()),
  )
  private fun c(v: Long) = v.toInt()
  val LIGHT_TONES = mapOf(
    "warm" to Tone(c(0xFFFFF4EE), intArrayOf(c(0xFFFFC2A0), c(0xFFFFB3CC), c(0xFFD9C8FF), c(0xFFFFE6D6)), c(0xFFF97316), intArrayOf(c(0xFFFFB38A), c(0xFFE8366F)), Color.WHITE),
    "blue" to Tone(c(0xFFEEF5FF), intArrayOf(c(0xFFA9D3FF), c(0xFF9EE6F0), c(0xFFC7CCFF), c(0xFFE2ECFF)), c(0xFF2563EB), intArrayOf(c(0xFF7DD3FC), c(0xFF2563EB)), Color.WHITE),
    "green" to Tone(c(0xFFEEFBF4), intArrayOf(c(0xFFA7F3D0), c(0xFFD9F99D), c(0xFFBAE6FD), c(0xFFE2F7EC)), c(0xFF10B981), intArrayOf(c(0xFF6EE7B7), c(0xFF10B981)), Color.WHITE),
    "violet" to Tone(c(0xFFF5F0FF), intArrayOf(c(0xFFD8C7FF), c(0xFFFBCFE8), c(0xFFC7D7FE), c(0xFFEDE6FF)), c(0xFF8B5CF6), intArrayOf(c(0xFFC4B5FD), c(0xFF8B5CF6)), Color.WHITE),
    "grey" to Tone(c(0xFFF3F4F7), intArrayOf(c(0xFFDADDE6), c(0xFFE9E3F0), c(0xFFD5E3EA), c(0xFFECEEF3)), c(0xFF94A3B8), intArrayOf(c(0xFFCBD5E1), c(0xFF64748B)), Color.WHITE),
  )
  fun tone(k: String) = (if (light) LIGHT_TONES else TONES).let { it[k] ?: it.getValue("violet") }

  private val faces = HashMap<String, Typeface>()
  private fun face(ctx: Context, file: String, fallback: Typeface) = faces.getOrPut(file) { runCatching { Typeface.createFromAsset(ctx.assets, "fonts/$file") }.getOrNull() ?: fallback }
  fun med(ctx: Context) = face(ctx, "fin_geist_med.ttf", Typeface.DEFAULT)
  fun semi(ctx: Context) = face(ctx, "fin_geist_semi.ttf", Typeface.create("sans-serif-medium", Typeface.NORMAL))
  fun bold(ctx: Context) = face(ctx, "fin_geist_bold.ttf", Typeface.DEFAULT_BOLD)
  fun heavy(ctx: Context) = face(ctx, "fin_geist_heavy.ttf", Typeface.DEFAULT_BOLD)
  fun black(ctx: Context) = face(ctx, "fin_geist_black.ttf", Typeface.DEFAULT_BOLD)

  fun dp(ctx: Context, v: Float): Int = (v * ctx.resources.displayMetrics.density + 0.5f).toInt()

  fun round(color: Int, radius: Float): GradientDrawable = GradientDrawable().apply { setColor(color); cornerRadius = radius }
  fun oval(color: Int): GradientDrawable = GradientDrawable().apply { shape = GradientDrawable.OVAL; setColor(color) }
  // Smoked glass: dark see-through fill with a thin light edge.
  // In light mode: frosted white with a bright edge.
  private fun glassFill(alpha: Float) = if (light) Color.argb((minOf(0.85f, 0.4f + alpha * 0.6f) * 255).toInt(), 255, 255, 255) else Color.argb((alpha * 255).toInt(), 12, 4, 24)
  private fun glassEdge() = if (light) Color.argb(240, 255, 255, 255) else Color.argb(31, 255, 255, 255)
  fun glass(ctx: Context, radius: Float, alpha: Float = 0.34f): GradientDrawable = GradientDrawable().apply {
    setColor(glassFill(alpha)); cornerRadius = radius; setStroke(dp(ctx, 1f), glassEdge())
  }
  fun glassOval(ctx: Context, alpha: Float = 0.34f): GradientDrawable = GradientDrawable().apply {
    shape = GradientDrawable.OVAL; setColor(glassFill(alpha)); setStroke(dp(ctx, 1f), glassEdge())
  }

  fun icon(ctx: Context, name: String, color: Int = WHITE): Drawable? {
    val id = iconId(ctx, name)
    if (id == 0) return null
    return ctx.getDrawable(id)?.mutate()?.apply { setTint(color) }
  }
  fun iconId(ctx: Context, name: String): Int = ctx.resources.getIdentifier("fin_m_$name", "drawable", ctx.packageName)

  fun initials(name: String?): String {
    val parts = (name ?: "").replace(Regex("[^\\p{L}\\p{N}\\s]"), " ").trim().split(Regex("\\s+")).filter { it.isNotEmpty() }
    if (parts.isEmpty() || parts[0].first().isDigit()) return ""
    return (if (parts.size > 1) "${parts[0].first()}${parts.last().first()}" else parts[0].take(2)).uppercase()
  }

  fun photo(ctx: Context, c: Caller): Bitmap? = c.photo?.let { p -> runCatching { ctx.contentResolver.openInputStream(Uri.parse(p))?.use { BitmapFactory.decodeStream(it) } }.getOrNull() }

  // Round avatar: the contact's photo, or initials.
  fun avatar(ctx: Context, c: Caller, sizePx: Int, bg: Int, fg: Int): Bitmap {
    val out = Bitmap.createBitmap(sizePx, sizePx, Bitmap.Config.ARGB_8888)
    val cv = Canvas(out)
    val ph = photo(ctx, c)
    if (ph != null) {
      val s = minOf(ph.width, ph.height)
      val sq = Bitmap.createScaledBitmap(Bitmap.createBitmap(ph, (ph.width - s) / 2, (ph.height - s) / 2, s, s), sizePx, sizePx, true)
      cv.drawCircle(sizePx / 2f, sizePx / 2f, sizePx / 2f, Paint(Paint.ANTI_ALIAS_FLAG).apply { shader = BitmapShader(sq, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP) })
      return out
    }
    cv.drawCircle(sizePx / 2f, sizePx / 2f, sizePx / 2f, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = bg })
    val ini = initials(c.name)
    if (ini.isNotEmpty()) {
      val p = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = fg; typeface = heavy(ctx); textSize = sizePx * 0.36f; textAlign = Paint.Align.CENTER }
      cv.drawText(ini, sizePx / 2f, sizePx / 2f - (p.descent() + p.ascent()) / 2f, p)
    } else icon(ctx, "person", fg)?.let { d -> val m = (sizePx * 0.24f).toInt(); d.setBounds(m, m, sizePx - m, sizePx - m); d.draw(cv) }
    return out
  }

  fun duration(ms: Long): String {
    val s = (ms / 1000).coerceAtLeast(0)
    val h = s / 3600; val m = (s % 3600) / 60; val sec = s % 60
    return if (h > 0) String.format(Locale.ENGLISH, "%d:%02d:%02d", h, m, sec) else String.format(Locale.ENGLISH, "%d:%02d", m, sec)
  }
}

// The colourful background: soft colour clouds, a little film grain, darker towards the bottom, and the photo if there is one.
class MeshView(ctx: Context) : View(ctx) {
  var tone: Tone = Ui.tone("violet"); set(v) { field = v; invalidate() }
  var photo: Bitmap? = null; set(v) { field = v; invalidate() }
  var fade = 0.72f; set(v) { field = v; invalidate() }
  private val p = Paint(Paint.ANTI_ALIAS_FLAG)
  private val grain: Bitmap by lazy {
    val r = Random(7); val b = Bitmap.createBitmap(160, 160, Bitmap.Config.ARGB_8888)
    for (x in 0 until 160) for (y in 0 until 160) { val v = r.nextInt(256); b.setPixel(x, y, Color.argb(r.nextInt(18), v, v, v)) }
    b
  }
  private val grainPaint by lazy { Paint().apply { shader = BitmapShader(grain, Shader.TileMode.REPEAT, Shader.TileMode.REPEAT) } }

  override fun onDraw(c: Canvas) {
    val w = width.toFloat(); val h = height.toFloat()
    c.drawColor(tone.base)
    val spots = arrayOf(floatArrayOf(0.12f, 0.08f, 0.75f), floatArrayOf(0.92f, 0.32f, 0.72f), floatArrayOf(0.18f, 0.66f, 0.72f), floatArrayOf(0.85f, 0.95f, 0.6f))
    for (i in spots.indices) {
      val (cx, cy, r) = spots[i].let { Triple(it[0] * w, it[1] * h, it[2] * w) }
      val col = tone.blobs[i]
      p.shader = RadialGradient(cx, cy, r, intArrayOf(col, Color.argb(120, Color.red(col), Color.green(col), Color.blue(col)), Color.argb(0, Color.red(col), Color.green(col), Color.blue(col))), floatArrayOf(0f, 0.45f, 1f), Shader.TileMode.CLAMP)
      c.drawCircle(cx, cy, r, p)
    }
    photo?.let { b ->
      val scale = maxOf(w / b.width, (h * 0.62f) / b.height)
      val bw = b.width * scale; val bh = b.height * scale
      val src = android.graphics.RectF((w - bw) / 2f, 0f, (w + bw) / 2f, bh)
      p.shader = null; p.alpha = 255
      c.drawBitmap(b, null, src, p)
      p.shader = LinearGradient(0f, bh * 0.45f, 0f, bh, Color.TRANSPARENT, tone.base, Shader.TileMode.CLAMP)
      c.drawRect(0f, bh * 0.45f, w, bh + 1, p)
    }
    val (sr, sg, sb) = if (Ui.light) Triple(Color.red(tone.base), Color.green(tone.base), Color.blue(tone.base)) else Triple(0, 0, 0)
    p.shader = LinearGradient(0f, h * 0.3f, 0f, h, intArrayOf(Color.TRANSPARENT, Color.argb((fade * 0.42f * 255).toInt(), sr, sg, sb), Color.argb((fade * 255).toInt(), sr, sg, sb)), floatArrayOf(0f, 0.32f, 1f), Shader.TileMode.CLAMP)
    c.drawRect(0f, 0f, w, h, p)
    p.shader = null
    c.drawRect(0f, 0f, w, h, grainPaint)
  }
}
