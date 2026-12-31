package expo.modules.finreader

import android.Manifest
import android.animation.ObjectAnimator
import android.animation.PropertyValuesHolder
import android.animation.ValueAnimator
import android.annotation.SuppressLint
import android.app.Activity
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.provider.ContactsContract
import android.telecom.Call
import android.telecom.CallAudioState
import android.telecom.PhoneAccountHandle
import android.telecom.TelecomManager
import android.telecom.VideoProfile
import android.text.TextUtils
import android.util.TypedValue
import android.view.Gravity
import android.view.HapticFeedbackConstants
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.WindowInsets
import android.view.WindowManager
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale

class CallActivity : Activity() {
  companion object {
    fun intent(ctx: Context): Intent = Intent(ctx, CallActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_USER_ACTION)
    fun open(ctx: Context) { runCatching { ctx.startActivity(intent(ctx)) } }
    val REPLIES = listOf("Can't talk now. I'll call you back.", "I'm driving. Will call you soon.", "In a meeting. Call you after.", "Please text me.")
  }

  private val ui = Handler(Looper.getMainLooper())
  private val listener: () -> Unit = { ui.post { render() } }
  private var shown: Call? = null
  private var who: Caller? = null
  private var tone: Tone = Ui.tone("violet")
  private var stats: CallStats? = null
  private var panel = "" // "", details, reply, sim, keypad
  private var range = 0 // details: 0 month, 1 three months, 2 year
  private var closing: Runnable? = null
  private var prox: PowerManager.WakeLock? = null
  private var pulse: List<ValueAnimator> = emptyList()
  private var typed = StringBuilder()
  private var compact = false

  private lateinit var root: FrameLayout
  private lateinit var mesh: MeshView
  private lateinit var mono: TextView
  private lateinit var content: LinearLayout
  private lateinit var statusDot: View
  private lateinit var status: TextView
  private lateinit var sim: TextView
  private lateinit var hold: LinearLayout
  private lateinit var holdText: TextView
  private lateinit var swapBtn: TextView
  private lateinit var mergeBtn: TextView
  private lateinit var identity: LinearLayout
  private lateinit var tagDot: View
  private lateinit var tag: TextView
  private lateinit var folder: TextView
  private lateinit var name: TextView
  private lateinit var role: TextView
  private lateinit var nameRow: LinearLayout
  private lateinit var flip: FrameLayout
  private lateinit var flipIcon: ImageView
  private var showNumber = false
  private var conf = 0
  private lateinit var chips: LinearLayout
  private lateinit var mid: FrameLayout
  private lateinit var details: LinearLayout
  private lateinit var reply: LinearLayout
  private lateinit var simPanel: LinearLayout
  private lateinit var simList: LinearLayout
  private lateinit var bottom: FrameLayout
  private lateinit var incoming: LinearLayout
  private lateinit var waiting: TextView
  private lateinit var ring1: View
  private lateinit var ring2: View
  private lateinit var outgoing: LinearLayout
  private lateinit var active: LinearLayout
  private lateinit var keypad: LinearLayout
  private lateinit var keyDigits: TextView
  private lateinit var endOnly: FrameLayout
  private lateinit var ended: LinearLayout
  private lateinit var bMute: GlassBtn
  private lateinit var bSpeaker: GlassBtn
  private lateinit var bHold: GlassBtn
  private lateinit var bExtra: GlassBtn
  private lateinit var bKeypad: GlassBtn
  private lateinit var oSpeaker: GlassBtn
  private lateinit var oMute: GlassBtn

  private fun dp(v: Float) = Ui.dp(this, v)
  private fun dp(v: Int) = Ui.dp(this, v.toFloat())
  private val tick = object : Runnable { override fun run() { renderStatus(); ui.postDelayed(this, 1000) } }

  @Suppress("DEPRECATION")
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    if (Build.VERSION.SDK_INT >= 27) { setShowWhenLocked(true); setTurnScreenOn(true) }
    else window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON)
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    Ui.light = Ui.isLight(this)
    tone = Ui.tone("violet")
    window.statusBarColor = Color.TRANSPARENT
    window.navigationBarColor = if (Ui.light) 0xFFF3F4F7.toInt() else Color.BLACK
    window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_LAYOUT_STABLE or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION or
      (if (Ui.light) View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR or (if (Build.VERSION.SDK_INT >= 26) View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR else 0) else 0)
    build()
    setContentView(root)
    prox = runCatching {
      val pm = getSystemService(PowerManager::class.java)!!
      if (pm.isWakeLockLevelSupported(PowerManager.PROXIMITY_SCREEN_OFF_WAKE_LOCK)) pm.newWakeLock(PowerManager.PROXIMITY_SCREEN_OFF_WAKE_LOCK, "fintrack:call") else null
    }.getOrNull()
  }

  override fun onResume() { super.onResume(); CallManager.listen(listener); render(); ui.post(tick) }
  override fun onPause() { super.onPause(); CallManager.unlisten(listener); ui.removeCallbacks(tick); proximity(false) }
  override fun onDestroy() { pulse.forEach { it.cancel() }; closing?.let { ui.removeCallbacks(it) }; proximity(false); super.onDestroy() }

  override fun dispatchTouchEvent(ev: MotionEvent): Boolean {
    if (ev.action == MotionEvent.ACTION_DOWN && ended.visibility == View.VISIBLE) stopClosing()
    return super.dispatchTouchEvent(ev)
  }

  @Deprecated("Back closes a panel first")
  override fun onBackPressed() {
    if (panel.isNotEmpty()) { panel = ""; render(); return }
    @Suppress("DEPRECATION") super.onBackPressed()
  }

  /* ================= small builders ================= */

  private fun text(size: Float, color: Int, face: Typeface): TextView = TextView(this).apply {
    setTextSize(TypedValue.COMPLEX_UNIT_SP, size); setTextColor(color); typeface = face; includeFontPadding = false
  }
  private fun heavy(size: Float, color: Int = Ui.WHITE) = text(size, color, Ui.heavy(this))
  private fun bold(size: Float, color: Int = Ui.WHITE) = text(size, color, Ui.bold(this))
  private fun semi(size: Float, color: Int = Ui.WHITE) = text(size, color, Ui.semi(this))
  private fun med(size: Float, color: Int = Ui.WHITE) = text(size, color, Ui.med(this))

  private fun lp(w: Int = ViewGroup.LayoutParams.WRAP_CONTENT, h: Int = ViewGroup.LayoutParams.WRAP_CONTENT, top: Int = 0, gravity: Int = -1) =
    LinearLayout.LayoutParams(w, h).apply { topMargin = top; if (gravity != -1) this.gravity = gravity }
  private fun weight(w: Float = 1f) = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, w)
  private fun row(gravity: Int = Gravity.CENTER_VERTICAL) = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; this.gravity = gravity }
  private fun col() = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
  private fun img(name: String, size: Int, color: Int = Ui.WHITE, rot: Float = 0f) = ImageView(this).apply {
    setImageDrawable(Ui.icon(this@CallActivity, name, color)); rotation = rot; layoutParams = FrameLayout.LayoutParams(dp(size), dp(size), Gravity.CENTER)
  }
  private fun dot(color: Int, size: Int = 7) = View(this).apply { background = Ui.oval(color); layoutParams = LinearLayout.LayoutParams(dp(size), dp(size)) }
  private fun haptic(v: View) = v.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY)
  private fun tapping(v: View, f: () -> Unit) = v.setOnClickListener { haptic(it); f() }

  private fun pill(label: String, light: Boolean = true, onTap: () -> Unit): TextView = bold(13f, if (light) tone.ink else Ui.WHITE).apply {
    text = label; gravity = Gravity.CENTER; setPadding(dp(14), 0, dp(14), 0); minHeight = dp(34)
    background = if (light) Ui.round(Ui.white(0.92f), dp(12f).toFloat()) else Ui.glass(this@CallActivity, dp(17f).toFloat())
    tapping(this, onTap)
  }

  // Round glass button with a label under it; solid white when switched on.
  inner class GlassBtn(private var icon: String, label: String, size: Int = 62, val onTap: () -> Unit) : LinearLayout(this@CallActivity) {
    private val circle = FrameLayout(context)
    private val image = ImageView(context)
    private val lbl = semi(12f, Ui.white(0.85f)).apply { text = label; gravity = Gravity.CENTER; maxLines = 1 }
    var on = false; set(v) { field = v; paint() }
    var usable = true; set(v) { field = v; alpha = if (v) 1f else 0.4f }
    init {
      orientation = VERTICAL; gravity = Gravity.CENTER_HORIZONTAL
      circle.addView(image, FrameLayout.LayoutParams(dp((size * 0.42f).toInt()), dp((size * 0.42f).toInt()), Gravity.CENTER))
      addView(circle, LayoutParams(dp(size), dp(size)))
      addView(lbl, lp(top = dp(8)))
      contentDescription = label
      setOnClickListener { if (usable) { haptic(this); onTap() } }
      paint()
    }
    fun label(s: String) { lbl.text = s; contentDescription = s }
    fun icon(n: String) { icon = n; paint() }
    private fun paint() {
      circle.background = if (on) Ui.oval(Ui.WHITE) else Ui.glassOval(context)
      image.setImageDrawable(Ui.icon(context, icon, if (on) tone.ink else Ui.WHITE))
    }
    fun retint() = paint()
  }

  private fun solid(icon: String, color: Int, size: Int, rot: Float, desc: String, onTap: () -> Unit) = FrameLayout(this).apply {
    background = Ui.oval(color); addView(img(icon, (size * 0.42f).toInt(), Ui.PURE, rot)); contentDescription = desc
    elevation = dp(10f).toFloat()
    tapping(this, onTap)
  }
  private fun labelled(v: View, size: Int, label: String) = col().apply {
    gravity = Gravity.CENTER_HORIZONTAL
    addView(v, LinearLayout.LayoutParams(dp(size), dp(size)))
    addView(semi(12.5f, Ui.white(0.88f)).apply { text = label }, lp(top = dp(10)))
  }

  /* ================= building ================= */

  private fun build() {
    root = FrameLayout(this)
    mesh = MeshView(this)
    root.addView(mesh, FrameLayout.LayoutParams(-1, -1))
    mono = TextView(this).apply {
      typeface = Ui.black(this@CallActivity); gravity = Gravity.CENTER_HORIZONTAL; includeFontPadding = false; maxLines = 1
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 210f)
      letterSpacing = -0.05f
      addOnLayoutChangeListener { v, _, _, _, _, _, _, _, _ ->
        val t = v as TextView
        t.paint.shader = LinearGradient(0f, 0f, 0f, t.height.toFloat() * 0.85f, Ui.white(if (Ui.light) 0.12f else 0.34f), Color.TRANSPARENT, Shader.TileMode.CLAMP)
      }
    }
    root.addView(mono, FrameLayout.LayoutParams(-1, -2, Gravity.TOP))

    content = col()
    root.addView(content, FrameLayout.LayoutParams(-1, -1))
    ended = col().apply { visibility = View.GONE }
    root.addView(ended, FrameLayout.LayoutParams(-1, -1))
    root.setOnApplyWindowInsetsListener @Suppress("DEPRECATION") { _, ins ->
      val (t, b) = if (Build.VERSION.SDK_INT >= 30) ins.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.ime()).let { it.top to it.bottom } else ins.systemWindowInsetTop to ins.systemWindowInsetBottom
      content.setPadding(dp(22), t + dp(12), dp(22), b + dp(24))
      ended.setPadding(dp(22), t + dp(12), dp(22), b + dp(20))
      (mono.layoutParams as FrameLayout.LayoutParams).topMargin = t + dp(if (compact) 36 else 60); mono.requestLayout()
      ins
    }

    // top row
    val top = row()
    val st = row().apply { setPadding(dp(12), 0, dp(14), 0); background = Ui.glass(this@CallActivity, dp(16f).toFloat()) }
    statusDot = dot(0xFF4ADE80.toInt())
    st.addView(statusDot)
    status = bold(12.5f).apply { setPadding(dp(8), 0, 0, 0) }
    st.addView(status)
    top.addView(st, LinearLayout.LayoutParams(-2, dp(32)))
    top.addView(View(this), LinearLayout.LayoutParams(0, 0, 1f))
    sim = semi(12f, Ui.white(0.85f)).apply { gravity = Gravity.CENTER; setPadding(dp(12), 0, dp(12), 0); background = Ui.glass(this@CallActivity, dp(16f).toFloat()) }
    top.addView(sim, LinearLayout.LayoutParams(-2, dp(32)))
    val min = FrameLayout(this).apply { background = Ui.glassOval(this@CallActivity); addView(img("down", 20)); contentDescription = "Minimise"; setOnClickListener { moveTaskToBack(true) } }
    top.addView(min, LinearLayout.LayoutParams(dp(32), dp(32)).apply { leftMargin = dp(8) })
    content.addView(top, lp(-1))

    hold = row().apply { visibility = View.GONE; setPadding(dp(14), dp(6), dp(6), dp(6)); background = Ui.glass(this@CallActivity, dp(20f).toFloat()) }
    hold.addView(ImageView(this).apply { setImageDrawable(Ui.icon(this@CallActivity, "pause", Ui.white(0.85f))) }, LinearLayout.LayoutParams(dp(16), dp(16)))
    holdText = bold(13f).apply { setPadding(dp(10), 0, dp(8), 0); maxLines = 1; ellipsize = TextUtils.TruncateAt.END }
    hold.addView(holdText, weight())
    mergeBtn = pill("Merge") { val m = shown ?: return@pill; val o = CallManager.others(m).firstOrNull() ?: return@pill; if (m.conferenceableCalls.contains(o)) m.conference(o) else m.mergeConference() }
    hold.addView(mergeBtn, LinearLayout.LayoutParams(-2, dp(32)).apply { rightMargin = dp(6) })
    swapBtn = pill("Swap") { val m = shown ?: return@pill; val o = CallManager.others(m).firstOrNull() ?: return@pill; if (m.details.can(Call.Details.CAPABILITY_SWAP_CONFERENCE)) m.swapConference() else o.unhold() }
    hold.addView(swapBtn, LinearLayout.LayoutParams(-2, dp(32)))
    content.addView(hold, lp(-1, top = dp(12)))

    content.addView(View(this), LinearLayout.LayoutParams(-1, 0, 1f))

    identity = col()
    val tagRow = row()
    val tg = row().apply { setPadding(dp(11), 0, dp(11), 0); background = Ui.round(Color.argb(235, 255, 255, 255), dp(9f).toFloat()) }
    tagDot = dot(tone.dot)
    tg.addView(tagDot)
    tag = bold(12.5f, 0xFF111111.toInt()).apply { setPadding(dp(7), 0, 0, 0) }
    tg.addView(tag)
    tagRow.addView(tg, LinearLayout.LayoutParams(-2, dp(28)))
    folder = semi(12.5f, Ui.white(0.75f)).apply { setPadding(dp(10), 0, 0, 0); maxLines = 1; ellipsize = TextUtils.TruncateAt.END }
    tagRow.addView(folder, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
    identity.addView(tagRow, lp(-1))
    // Name, with a small ⇄ beside it that shows the number in its place.
    nameRow = row(Gravity.BOTTOM)
    name = heavy(50f).apply { letterSpacing = -0.04f; setLineSpacing(0f, 0.92f); maxLines = 3; ellipsize = TextUtils.TruncateAt.END }
    name.maxWidth = nameRoom()
    nameRow.addView(name, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT))
    flip = FrameLayout(this).apply {
      background = Ui.glassOval(this@CallActivity); addView(img("swap", 18).also { flipIcon = it }); contentDescription = "Show number"
      tapping(this) { showNumber = !showNumber; who?.let { paintName(it, conf) } }
    }
    nameRow.addView(flip, LinearLayout.LayoutParams(dp(34), dp(34)).apply { leftMargin = dp(10); bottomMargin = dp(8) })
    identity.addView(nameRow, lp(-1, top = dp(12)))
    role = semi(15f, Ui.white(0.72f)).apply { maxLines = 1; ellipsize = TextUtils.TruncateAt.END }
    identity.addView(role, lp(-1, top = dp(10)))
    content.addView(identity, lp(-1))

    chips = col()
    content.addView(chips, lp(-1, top = dp(16)))

    mid = FrameLayout(this).apply { visibility = View.GONE }
    content.addView(mid, lp(-1, top = dp(12)))
    buildDetails(); buildReply(); buildSim()

    bottom = FrameLayout(this)
    content.addView(bottom, lp(-1, top = dp(22)))
    buildIncoming(); buildOutgoing(); buildActive(); buildKeypad()
    endOnly = FrameLayout(this).apply { addView(solid("handset", Ui.RED, 72, 135f, "End call") { shown?.disconnect() }, FrameLayout.LayoutParams(dp(72), dp(72), Gravity.CENTER)) }
    bottom.addView(endOnly, FrameLayout.LayoutParams(-1, dp(80)))
  }

  private fun chip(icon: String, strong: String, rest: String, tap: (() -> Unit)?) = row().apply {
    setPadding(dp(12), 0, dp(if (tap != null) 8 else 14), 0); background = Ui.glass(this@CallActivity, dp(20f).toFloat())
    addView(ImageView(context).apply { setImageDrawable(Ui.icon(context, icon, Ui.white(0.9f))) }, LinearLayout.LayoutParams(dp(16), dp(16)))
    addView(heavy(13.5f).apply { text = strong; setPadding(dp(8), 0, dp(6), 0) })
    addView(med(13f, Ui.white(0.72f)).apply { text = rest; maxLines = 1 })
    if (tap != null) {
      addView(ImageView(context).apply { setImageDrawable(Ui.icon(context, "chev", Ui.white(0.55f))) }, LinearLayout.LayoutParams(dp(16), dp(16)).apply { leftMargin = dp(4) })
      tapping(this, tap)
    }
  }

  private fun fillChips() {
    chips.removeAllViews()
    val s = stats ?: return
    val last = s.all.firstOrNull()
    val month = s.since(CallStats.startOfMonth())
    val open = { panel = "details"; render() }
    val a = if (last != null) chip("clock", "Last call", CallStats.whenText(last.date), open) else chip("person", "First call", "with you", null)
    chips.addView(a, LinearLayout.LayoutParams(-2, dp(40)))
    if (last != null) chips.addView(chip("bars", if (month.size == 1) "1 call" else "${month.size} calls", "this month", open), LinearLayout.LayoutParams(-2, dp(40)).apply { topMargin = dp(8) })
  }

  private fun buildIncoming() {
    incoming = col()
    waiting = pill("End current call & answer", light = false) {
      val r = CallManager.ringing() ?: return@pill
      CallManager.calls.filter { it != r }.forEach { it.disconnect() }
      r.answer(VideoProfile.STATE_AUDIO_ONLY)
    }.apply { visibility = View.GONE }
    incoming.addView(waiting, lp(-2, dp(38), gravity = Gravity.CENTER_HORIZONTAL))
    val r = row(Gravity.BOTTOM).apply { setPadding(dp(6), 0, dp(6), 0) }
    r.addView(labelled(solid("handset", Ui.RED, 76, 135f, "Decline") { CallManager.ringing()?.reject(false, null) }, 76, "Decline"))
    r.addView(View(this), LinearLayout.LayoutParams(0, 0, 1f))
    val msg = FrameLayout(this).apply { background = Ui.glassOval(this@CallActivity); addView(img("bubble", 22)); contentDescription = "Reply with a message"; tapping(this) { panel = "reply"; render() } }
    r.addView(labelled(msg, 56, "Message"))
    r.addView(View(this), LinearLayout.LayoutParams(0, 0, 1f))
    val answerBox = FrameLayout(this)
    ring1 = View(this).apply { background = Ui.oval(Color.argb(70, 48, 209, 88)) }
    ring2 = View(this).apply { background = Ui.oval(Color.argb(40, 48, 209, 88)) }
    answerBox.addView(ring1, FrameLayout.LayoutParams(dp(76), dp(76), Gravity.CENTER))
    answerBox.addView(ring2, FrameLayout.LayoutParams(dp(76), dp(76), Gravity.CENTER))
    answerBox.addView(solid("handset", Ui.GREEN, 76, 0f, "Answer") { CallManager.ringing()?.answer(VideoProfile.STATE_AUDIO_ONLY) }, FrameLayout.LayoutParams(dp(76), dp(76), Gravity.CENTER))
    answerBox.clipChildren = false
    r.addView(labelled(answerBox, 76, "Answer"))
    r.clipChildren = false; incoming.clipChildren = false
    incoming.addView(r, lp(-1, top = dp(14)))
    bottom.addView(incoming, FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM))
    bottom.clipChildren = false; content.clipChildren = false
  }

  private fun buildOutgoing() {
    outgoing = col()
    val r = row()
    oSpeaker = GlassBtn("speaker", "Speaker") { toggleSpeaker() }
    oMute = GlassBtn("micoff", "Mute") { CallManager.service?.mute(!(CallManager.audio?.isMuted ?: false)) }
    val oKey = GlassBtn("dialpad", "Keypad") { panel = "keypad"; typed = StringBuilder(); render() }
    listOf(oSpeaker, oMute, oKey).forEach { r.addView(it, weight()) }
    outgoing.addView(r, lp(-1))
    outgoing.addView(solid("handset", Ui.RED, 72, 135f, "End call") { shown?.disconnect() }, lp(dp(72), dp(72), top = dp(24), gravity = Gravity.CENTER_HORIZONTAL))
    bottom.addView(outgoing, FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM))
  }

  private fun buildActive() {
    active = col()
    val box = col().apply { setPadding(dp(6), dp(18), dp(6), dp(16)); background = Ui.glass(this@CallActivity, dp(30f).toFloat()) }
    bMute = GlassBtn("micoff", "Mute") { CallManager.service?.mute(!(CallManager.audio?.isMuted ?: false)) }
    bKeypad = GlassBtn("dialpad", "Keypad") { panel = "keypad"; typed = StringBuilder(); render() }
    bSpeaker = GlassBtn("speaker", "Speaker") { toggleSpeaker() }
    bHold = GlassBtn("pause", "Hold") { val c = shown ?: return@GlassBtn; if (CallManager.stateOf(c) == Call.STATE_HOLDING) c.unhold() else c.hold() }
    val bAdd = GlassBtn("addcall", "Add call") { Pending.set(this, "Dialer", ""); runCatching { Pending.openApp(this) } }
    bExtra = GlassBtn("note", "Notes") {
      val a = CallManager.audio
      if (a != null && a.supportedRouteMask and CallAudioState.ROUTE_BLUETOOTH != 0) CallManager.service?.route(if (a.route == CallAudioState.ROUTE_BLUETOOTH) CallAudioState.ROUTE_EARPIECE else CallAudioState.ROUTE_BLUETOOTH)
      else { Pending.set(this, "Contact", shown?.let { CallManager.numberOf(it) }); runCatching { Pending.openApp(this) } }
    }
    val r1 = row(); listOf(bMute, bKeypad, bSpeaker).forEach { r1.addView(it, weight()) }
    val r2 = row(); listOf(bHold, bAdd, bExtra).forEach { r2.addView(it, weight()) }
    box.addView(r1, lp(-1)); box.addView(r2, lp(-1, top = dp(16)))
    active.addView(box, lp(-1))
    active.addView(solid("handset", Ui.RED, 70, 135f, "End call") { shown?.disconnect() }, lp(dp(70), dp(70), top = dp(20), gravity = Gravity.CENTER_HORIZONTAL))
    bottom.addView(active, FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM))
  }

  private fun toggleSpeaker() {
    val a = CallManager.audio ?: return
    val s = CallManager.service ?: return
    s.route(if (a.route == CallAudioState.ROUTE_SPEAKER) (if (a.supportedRouteMask and CallAudioState.ROUTE_WIRED_HEADSET != 0) CallAudioState.ROUTE_WIRED_HEADSET else CallAudioState.ROUTE_EARPIECE) else CallAudioState.ROUTE_SPEAKER)
  }

  @SuppressLint("ClickableViewAccessibility")
  private fun buildKeypad() {
    keypad = col().apply { setPadding(dp(10), dp(14), dp(10), dp(12)); background = Ui.glass(this@CallActivity, dp(30f).toFloat(), 0.42f) }
    keyDigits = heavy(30f).apply { gravity = Gravity.CENTER; maxLines = 1; ellipsize = TextUtils.TruncateAt.START; letterSpacing = 0.08f }
    keypad.addView(keyDigits, lp(-1, dp(40)))
    val keys = listOf("1" to "", "2" to "ABC", "3" to "DEF", "4" to "GHI", "5" to "JKL", "6" to "MNO", "7" to "PQRS", "8" to "TUV", "9" to "WXYZ", "*" to "", "0" to "+", "#" to "")
    for (r in 0 until 4) {
      val line = row()
      for (c in 0 until 3) {
        val (d, l) = keys[r * 3 + c]
        val key = col().apply {
          gravity = Gravity.CENTER; background = Ui.oval(Ui.white(0.1f)); contentDescription = d
          addView(heavy(26f).apply { text = d; gravity = Gravity.CENTER })
          if (l.isNotEmpty()) addView(bold(9.5f, Ui.white(0.6f)).apply { text = l; letterSpacing = 0.15f; gravity = Gravity.CENTER; setPadding(0, dp(2), 0, 0) })
          setOnTouchListener { v, e ->
            when (e.action) {
              MotionEvent.ACTION_DOWN -> { v.alpha = 0.6f; haptic(v); shown?.playDtmfTone(d[0]); typed.append(d); keyDigits.text = typed }
              MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> { v.alpha = 1f; shown?.stopDtmfTone() }
            }
            true
          }
        }
        val cell = FrameLayout(this)
        cell.addView(key, FrameLayout.LayoutParams(dp(64), dp(64), Gravity.CENTER))
        line.addView(cell, LinearLayout.LayoutParams(0, dp(72), 1f))
      }
      keypad.addView(line, lp(-1))
    }
    val end = row()
    end.addView(View(this), LinearLayout.LayoutParams(0, 0, 1f))
    end.addView(solid("handset", Ui.RED, 62, 135f, "End call") { shown?.disconnect() }, LinearLayout.LayoutParams(dp(62), dp(62)))
    end.addView(bold(14f).apply { text = "Hide"; gravity = Gravity.CENTER; setOnClickListener { panel = ""; render() } }, LinearLayout.LayoutParams(0, dp(48), 1f))
    keypad.addView(end, lp(-1, top = dp(8)))
    bottom.addView(keypad, FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM))
  }

  private fun panelBox() = col().apply { setPadding(dp(16), dp(16), dp(16), dp(14)); background = Ui.glass(this@CallActivity, dp(30f).toFloat(), 0.5f) }

  private fun buildDetails() {
    details = panelBox()
    mid.addView(details, FrameLayout.LayoutParams(-1, -2))
  }

  private fun fillDetails() {
    details.removeAllViews()
    val c = who ?: return
    val s = stats ?: CallStats(emptyList())
    val head = row()
    head.addView(ImageView(this).apply { setImageBitmap(Ui.avatar(this@CallActivity, c, dp(44), tone.blobs[1], Ui.WHITE)) }, LinearLayout.LayoutParams(dp(44), dp(44)))
    val t = col().apply { setPadding(dp(12), 0, 0, 0) }
    t.addView(heavy(17f).apply { text = c.title; maxLines = 1; ellipsize = TextUtils.TruncateAt.END })
    t.addView(med(12.5f, Ui.white(0.7f)).apply { text = listOfNotNull(c.relation, c.folder?.replace(" / ", " › ")).joinToString(" · ").ifBlank { CallerInfo.pretty(c.number) }; maxLines = 1 })
    head.addView(t, weight())
    head.addView(FrameLayout(this).apply { background = Ui.glassOval(this@CallActivity); addView(img("close", 18)); contentDescription = "Close"; tapping(this) { panel = ""; render() } }, LinearLayout.LayoutParams(dp(34), dp(34)))
    details.addView(head, lp(-1))

    val seg = row().apply { setPadding(dp(4), dp(4), dp(4), dp(4)); background = Ui.round(Ui.white(0.08f), dp(14f).toFloat()) }
    listOf("This month", "3 months", "Year").forEachIndexed { i, l ->
      seg.addView(bold(12.5f, if (i == range) tone.ink else Ui.white(0.6f)).apply {
        text = l; gravity = Gravity.CENTER; if (i == range) background = Ui.round(Ui.white(0.92f), dp(10f).toFloat())
        tapping(this) { range = i; fillDetails() }
      }, LinearLayout.LayoutParams(0, dp(32), 1f))
    }
    details.addView(seg, lp(-1, top = dp(14)))

    // buckets
    val cal = Calendar.getInstance()
    val labels = ArrayList<String>(); val counts = ArrayList<Int>()
    val from: Long
    val mon = SimpleDateFormat("MMM", Locale.ENGLISH)
    when (range) {
      0 -> {
        from = CallStats.startOfMonth()
        val days = cal.getActualMaximum(Calendar.DAY_OF_MONTH)
        val m = mon.format(cal.time)
        var d = 1
        while (d <= days) {
          val e = minOf(d + 6, days)
          labels.add(if (d == 1) "1–7 $m" else "$d–$e")
          val a = from + (d - 1) * 86_400_000L; val b = from + e * 86_400_000L
          counts.add(s.all.count { it.date in a until b })
          d = e + 1
        }
      }
      else -> {
        val n = if (range == 1) 3 else 12
        from = CallStats.startOfMonth(n - 1)
        for (i in n - 1 downTo 0) {
          val a = CallStats.startOfMonth(i); val b = if (i == 0) Long.MAX_VALUE else CallStats.startOfMonth(i - 1)
          val mc = Calendar.getInstance().apply { timeInMillis = a }
          labels.add(if (n == 12) mon.format(mc.time).take(1) else mon.format(mc.time))
          counts.add(s.all.count { it.date in a until b })
        }
      }
    }
    val list = s.since(from)
    val talked = list.sumOf { it.duration }
    val big = row(Gravity.BOTTOM)
    val bc = col()
    bc.addView(heavy(30f).apply { text = if (list.size == 1) "1 call" else "${list.size} calls"; letterSpacing = -0.03f })
    bc.addView(med(12.5f, Ui.white(0.7f)).apply { text = if (list.isEmpty()) "Nothing yet" else "${CallStats.minutes(talked)} talked · avg ${CallStats.minutes(talked / maxOf(1, list.count { it.duration > 0 }))}" }, lp(top = dp(4)))
    big.addView(bc, weight())
    if (range == 0) {
      val prev = s.all.count { it.date in CallStats.startOfMonth(1) until CallStats.startOfMonth() }
      val diff = list.size - prev
      val pm = mon.format(Calendar.getInstance().apply { timeInMillis = CallStats.startOfMonth(1) }.time)
      big.addView(bold(12f, if (diff > 0) 0xFF86EFAC.toInt() else Ui.white(0.65f)).apply { text = if (diff == 0) "Same as $pm" else "${if (diff > 0) "+" else "−"}${kotlin.math.abs(diff)} vs $pm" })
    }
    details.addView(big, lp(-1, top = dp(16)))
    details.addView(Bars(this, counts.toIntArray(), labels.toTypedArray(), tone.bar), lp(-1, dp(92), top = dp(12)))

    val tiles = row()
    listOf(list.count { it.incoming } to "Incoming", list.count { it.outgoing } to "Outgoing", list.count { it.missed } to "Missed").forEachIndexed { i, (n, l) ->
      tiles.addView(col().apply {
        setPadding(dp(12), dp(10), dp(12), dp(10)); background = Ui.round(Ui.white(0.08f), dp(14f).toFloat())
        addView(heavy(17f).apply { text = "$n" })
        addView(med(11.5f, Ui.white(0.65f)).apply { text = l }, lp(top = dp(3)))
      }, LinearLayout.LayoutParams(0, -2, 1f).apply { if (i > 0) leftMargin = dp(8) })
    }
    details.addView(tiles, lp(-1, top = dp(14)))
    if (s.all.isNotEmpty()) {
      details.addView(bold(11f, Ui.white(0.55f)).apply { text = "RECENT"; letterSpacing = 0.09f }, lp(top = dp(14)))
      val fmt = SimpleDateFormat("EEE d MMM, h:mm a", Locale.ENGLISH)
      s.all.take(2).forEachIndexed { i, e ->
        val line = row().apply { setPadding(0, dp(9), 0, dp(9)) }
        line.addView(FrameLayout(this).apply { background = Ui.oval(Ui.white(0.1f)); addView(img(if (e.missed) "missed" else if (e.outgoing) "callout" else "callin", 15)) }, LinearLayout.LayoutParams(dp(28), dp(28)))
        line.addView(semi(13f).apply { text = fmt.format(e.date).replace("AM", "am").replace("PM", "pm"); setPadding(dp(10), 0, 0, 0) }, weight())
        line.addView(semi(12.5f, Ui.white(0.7f)).apply { text = if (e.missed) "Missed" else CallStats.minutes(e.duration) })
        details.addView(line, lp(-1))
        if (i == 0) details.addView(View(this).apply { setBackgroundColor(Ui.white(0.08f)) }, lp(-1, 1))
      }
    }
  }

  private fun buildReply() {
    reply = panelBox()
    reply.addView(heavy(16f).apply { text = "Decline and send" })
    REPLIES.forEach { r ->
      reply.addView(semi(14f).apply {
        text = r; setPadding(dp(14), dp(13), dp(14), dp(13)); background = Ui.round(Ui.white(0.1f), dp(14f).toFloat())
        tapping(this) { CallManager.ringing()?.reject(true, r) }
      }, lp(-1, top = dp(8)))
    }
    val own = row().apply { background = Ui.round(Ui.white(0.1f), dp(14f).toFloat()); setPadding(dp(14), 0, dp(6), 0) }
    val input = EditText(this).apply {
      hint = "Write your own…"; setHintTextColor(Ui.white(0.5f)); setTextColor(Ui.WHITE); background = null; typeface = Ui.semi(this@CallActivity)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f); imeOptions = EditorInfo.IME_ACTION_SEND; isSingleLine = true
    }
    own.addView(input, LinearLayout.LayoutParams(0, dp(48), 1f))
    val send = { val t = input.text.toString().trim(); if (t.isNotEmpty()) CallManager.ringing()?.reject(true, t) }
    own.addView(pill("Send") { send() }, LinearLayout.LayoutParams(-2, dp(36)))
    input.setOnEditorActionListener { _, _, _ -> send(); true }
    reply.addView(own, lp(-1, top = dp(8)))
    reply.addView(bold(14f, Ui.white(0.8f)).apply { text = "Cancel"; gravity = Gravity.CENTER; setOnClickListener { panel = ""; render() } }, lp(-1, dp(42), top = dp(4)))
    mid.addView(reply, FrameLayout.LayoutParams(-1, -2))
  }

  private fun buildSim() {
    simPanel = panelBox()
    simPanel.addView(heavy(17f).apply { text = "Call with" })
    simList = col()
    simPanel.addView(simList, lp(-1, top = dp(10)))
    mid.addView(simPanel, FrameLayout.LayoutParams(-1, -2))
  }

  @Suppress("DEPRECATION")
  private fun fillSims(c: Call) {
    if (simList.childCount > 0) return
    val tm = getSystemService(TelecomManager::class.java)!!
    val handles: List<PhoneAccountHandle> = (c.details.intentExtras?.getParcelableArrayList<PhoneAccountHandle>(Call.AVAILABLE_PHONE_ACCOUNTS)
      ?: c.details.extras?.getParcelableArrayList<PhoneAccountHandle>(Call.AVAILABLE_PHONE_ACCOUNTS)
      ?: runCatching { tm.callCapablePhoneAccounts }.getOrNull() ?: emptyList())
    handles.forEachIndexed { i, h ->
      val label = runCatching { tm.getPhoneAccount(h) }.getOrNull()?.label?.toString()?.ifBlank { null } ?: "SIM ${i + 1}"
      val line = row().apply {
        setPadding(dp(16), 0, dp(16), 0); background = Ui.round(Ui.white(0.1f), dp(16f).toFloat())
        addView(ImageView(context).apply { setImageDrawable(Ui.icon(context, "sim")) }, LinearLayout.LayoutParams(dp(20), dp(20)))
        addView(heavy(16f).apply { text = label; setPadding(dp(12), 0, 0, 0) }, weight())
        addView(semi(12.5f, Ui.white(0.6f)).apply { text = "SIM ${i + 1}" })
        tapping(this) { c.phoneAccountSelected(h, false) }
      }
      simList.addView(line, lp(-1, dp(56), top = if (i > 0) dp(10) else 0))
    }
  }

  /* ================= showing ================= */

  private fun bind(c: Caller, conference: Int = 0) {
    if (who?.number != c.number) showNumber = false
    who = c; conf = conference
    tone = Ui.tone(c.tone)
    mesh.tone = tone
    val ph = Ui.photo(this, c)
    mesh.photo = ph
    mono.visibility = if (ph != null) View.GONE else View.VISIBLE
    mono.text = Ui.initials(c.name).ifEmpty { if (c.known || c.name != null) "" else "?" }
    tagDot.background = Ui.oval(tone.dot)
    tag.text = if (conference > 0) "Conference" else c.tag
    folder.text = if (conference > 0) "" else c.tagSide ?: ""
    paintName(c, conference)
    listOf(bMute, bKeypad, bSpeaker, bHold, bExtra, oSpeaker, oMute).forEach { it.retint() }
    stats = null; chips.removeAllViews()
    val number = c.number
    Thread {
      val s = CallStats.of(applicationContext, number)
      ui.post { if (who === c) { stats = s; fillChips(); if (panel == "details") fillDetails() } }
    }.start()
  }

  // The name (last word on its own line), or the number on one line; under it Work › Idealake › Designer.
  private fun paintName(c: Caller, conference: Int) {
    val split = { t: String -> val w = t.trim(); val k = w.lastIndexOf(' '); if (k > 0) w.substring(0, k) + "\n" + w.substring(k + 1) else w }
    val hasName = c.name != null && conference == 0
    flip.visibility = if (hasName && CallerInfo.pretty(c.number).isNotBlank()) View.VISIBLE else View.GONE
    flip.background = if (showNumber) Ui.oval(Ui.WHITE) else Ui.glassOval(this)
    flipIcon.setImageDrawable(Ui.icon(this, "swap", if (showNumber) tone.ink else Ui.WHITE))
    val full = if (compact) 40f else 50f
    if (showNumber && hasName) {
      val n = CallerInfo.pretty(c.number)
      name.maxLines = 1; name.text = n
      // Shrink until the whole number fits on one line next to the ⇄.
      val room = nameRoom() - dp(4).toFloat()
      val pt = android.graphics.Paint(name.paint)
      var sp = full
      while (sp > 18f) { pt.textSize = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, sp, resources.displayMetrics); if (pt.measureText(n) <= room) break; sp -= 1f }
      name.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp)
      role.text = listOfNotNull(c.name, c.label ?: "Mobile").joinToString("  ·  ")
      role.visibility = View.VISIBLE
      return
    }
    name.maxLines = 3
    name.setTextSize(TypedValue.COMPLEX_UNIT_SP, full)
    name.text = if (conference > 0) split("Conference call") else if (c.name != null) split(c.title) else split(CallerInfo.pretty(c.number))
    val parts = c.crumb
    when {
      conference > 0 -> role.text = "$conference people"
      parts.isNotEmpty() -> {
        val sb = android.text.SpannableStringBuilder()
        parts.forEachIndexed { i, p ->
          if (i > 0) { val s0 = sb.length; sb.append("  ›  "); sb.setSpan(android.text.style.ForegroundColorSpan(Ui.white(0.4f)), s0, sb.length, 0) }
          val s0 = sb.length; sb.append(p)
          if (i == parts.lastIndex) { sb.setSpan(android.text.style.ForegroundColorSpan(Ui.WHITE), s0, sb.length, 0); sb.setSpan(android.text.style.StyleSpan(Typeface.BOLD), s0, sb.length, 0) }
        }
        role.text = sb
      }
      !c.known && c.name == null -> role.text = "Mobile · not saved"
      else -> role.text = ""
    }
    role.visibility = if (role.text.isNullOrEmpty()) View.GONE else View.VISIBLE
  }

  // Screen width less the side padding and the ⇄ button beside the name.
  private fun nameRoom() = resources.displayMetrics.widthPixels - dp(44) - dp(46)

  private fun show(v: View?) { listOf(incoming, outgoing, active, keypad, endOnly).forEach { it.visibility = if (it == v) View.VISIBLE else View.GONE } }
  private fun showMid(v: View?) {
    listOf(details, reply, simPanel).forEach { it.visibility = if (it == v) View.VISIBLE else View.GONE }
    mid.visibility = if (v != null) View.VISIBLE else View.GONE
    identity.visibility = if (v != null) View.GONE else View.VISIBLE
  }

  private fun setCompact(on: Boolean) {
    if (compact == on) return
    compact = on
    who?.let { paintName(it, conf) } ?: name.setTextSize(TypedValue.COMPLEX_UNIT_SP, if (on) 40f else 50f)
    mono.setTextSize(TypedValue.COMPLEX_UNIT_SP, if (on) 150f else 210f)
    root.requestApplyInsets()
  }

  private fun render() {
    val ring = CallManager.ringing()
    val main = CallManager.primary()
    val c = ring ?: main
    if (c == null) { renderEnded(); return }
    if (ended.visibility == View.VISIBLE) { ended.visibility = View.GONE; content.visibility = View.VISIBLE }
    closing?.let { ui.removeCallbacks(it) }; closing = null
    val kids = c.children.size
    if (c != shown || who == null) { shown = c; panel = ""; simList.removeAllViews(); bind(CallerInfo.of(this, CallManager.numberOf(c)), kids) }
    else if (kids > 0) name.text = "Conference\ncall"
    sim.text = CallerInfo.simLabel(this, c.details?.accountHandle) ?: ""
    sim.visibility = if (sim.text.isNullOrEmpty()) View.GONE else View.VISIBLE
    val st = CallManager.stateOf(c)
    pulseOn(ring != null)

    val other = if (ring != null) main?.takeIf { it != ring } else CallManager.others(c).firstOrNull()
    if (other != null) {
      val o = CallerInfo.of(this, CallManager.numberOf(other))
      holdText.text = (if (ring != null) "On call with " else if (CallManager.stateOf(other) == Call.STATE_HOLDING) "On hold · " else "") + (if (other.children.isNotEmpty()) "Conference" else o.title)
      hold.visibility = View.VISIBLE
      swapBtn.visibility = if (ring == null) View.VISIBLE else View.GONE
      mergeBtn.visibility = if (ring == null && (c.conferenceableCalls.contains(other) || c.details.can(Call.Details.CAPABILITY_MERGE_CONFERENCE))) View.VISIBLE else View.GONE
    } else hold.visibility = View.GONE

    val dialling = st == Call.STATE_DIALING || st == Call.STATE_CONNECTING
    when {
      ring != null -> {
        setCompact(false)
        waiting.visibility = if (main != null && main != ring) View.VISIBLE else View.GONE
        if (panel != "details" && panel != "reply") panel = ""
        showMid(if (panel == "details") details.also { fillDetails() } else if (panel == "reply") reply else null)
        chips.visibility = if (panel.isEmpty()) View.VISIBLE else View.GONE
        show(incoming)
      }
      st == Call.STATE_SELECT_PHONE_ACCOUNT -> { setCompact(false); fillSims(c); showMid(simPanel); chips.visibility = View.GONE; show(endOnly) }
      panel == "keypad" -> { setCompact(true); keyDigits.text = typed; showMid(null); identity.visibility = View.GONE; chips.visibility = View.GONE; show(keypad) }
      dialling -> {
        setCompact(false)
        if (panel == "reply") panel = ""
        showMid(if (panel == "details") details.also { fillDetails() } else null)
        chips.visibility = if (panel.isEmpty()) View.VISIBLE else View.GONE
        show(outgoing); paintButtons(c, st)
      }
      else -> { setCompact(true); panel = ""; showMid(null); chips.visibility = View.GONE; show(active); paintButtons(c, st) }
    }
    renderStatus()
    val a = CallManager.audio
    proximity(ring == null && st == Call.STATE_ACTIVE && panel != "keypad" && (a == null || a.route == CallAudioState.ROUTE_EARPIECE))
  }

  private fun paintButtons(c: Call, st: Int) {
    val a = CallManager.audio
    bMute.on = a?.isMuted == true; oMute.on = bMute.on
    bSpeaker.on = a?.route == CallAudioState.ROUTE_SPEAKER; oSpeaker.on = bSpeaker.on
    bHold.on = st == Call.STATE_HOLDING
    bHold.label(if (st == Call.STATE_HOLDING) "Resume" else "Hold")
    bHold.icon(if (st == Call.STATE_HOLDING) "play" else "pause")
    bHold.usable = c.details.can(Call.Details.CAPABILITY_HOLD) || c.details.can(Call.Details.CAPABILITY_SUPPORT_HOLD) || st == Call.STATE_HOLDING
    bKeypad.usable = st == Call.STATE_ACTIVE
    val bt = a != null && a.supportedRouteMask and CallAudioState.ROUTE_BLUETOOTH != 0
    bExtra.icon(if (bt) "bluetooth" else "note")
    bExtra.label(if (bt) "Bluetooth" else "Notes")
    bExtra.on = bt && a?.route == CallAudioState.ROUTE_BLUETOOTH
  }

  private fun renderStatus() {
    val ring = CallManager.ringing()
    val c = ring ?: CallManager.primary() ?: return
    val st = CallManager.stateOf(c)
    val t0 = c.details?.connectTimeMillis ?: 0L
    val (label, color) = when {
      ring != null -> (if (CallManager.primary()?.let { it != ring } == true) "Call waiting" else "Incoming call") to 0xFF4ADE80.toInt()
      st == Call.STATE_DIALING || st == Call.STATE_CONNECTING -> "Calling…" to 0xFFFBBF24.toInt()
      st == Call.STATE_SELECT_PHONE_ACCOUNT -> "Choose a SIM" to 0xFFFBBF24.toInt()
      st == Call.STATE_HOLDING -> "On hold" to 0xFFFBBF24.toInt()
      st == Call.STATE_DISCONNECTING -> "Ending…" to Ui.RED
      st == Call.STATE_ACTIVE && t0 > 0 -> Ui.duration(System.currentTimeMillis() - t0) to 0xFF4ADE80.toInt()
      else -> "Connected" to 0xFF4ADE80.toInt()
    }
    status.text = label
    statusDot.background = Ui.oval(color)
  }

  /* ---------- after the call ---------- */

  private fun renderEnded() {
    val e = CallManager.ended
    if (e == null) { finish(); return }
    if (ended.visibility == View.VISIBLE) return
    pulseOn(false); proximity(false); panel = ""
    val c = who?.takeIf { CallerInfo.digits(it.number) == CallerInfo.digits(e.number) } ?: CallerInfo.of(this, e.number).also { who = it; tone = Ui.tone(it.tone); mesh.tone = tone }
    mesh.photo = null; mono.visibility = View.GONE; mesh.fade = 0.7f
    content.visibility = View.GONE
    ended.removeAllViews(); ended.visibility = View.VISIBLE
    val talked = e.connectedAt > 0

    val top = row()
    val p = row().apply { setPadding(dp(9), 0, dp(13), 0); background = Ui.glass(this@CallActivity, dp(16f).toFloat()) }
    p.addView(FrameLayout(this).apply { background = Ui.oval(if (talked) Ui.GREEN else Ui.white(0.25f)); addView(img(if (talked) "check" else if (e.incoming) "missed" else "close", 12)) }, LinearLayout.LayoutParams(dp(18), dp(18)))
    p.addView(bold(12.5f).apply { text = if (talked) "Call ended" else if (e.missed && e.incoming) "Missed call" else if (e.incoming) "Declined" else "Not answered"; setPadding(dp(7), 0, 0, 0) })
    top.addView(p, LinearLayout.LayoutParams(-2, dp(32)))
    top.addView(View(this), LinearLayout.LayoutParams(0, 0, 1f))
    top.addView(semi(12f, Ui.white(0.85f)).apply { text = listOfNotNull(if (e.incoming) "Incoming" else "Outgoing", e.sim?.substringBefore(" ·")).joinToString(" · "); gravity = Gravity.CENTER; setPadding(dp(12), 0, dp(12), 0); background = Ui.glass(this@CallActivity, dp(16f).toFloat()) }, LinearLayout.LayoutParams(-2, dp(32)))
    ended.addView(top, lp(-1))

    val head = row()
    head.addView(ImageView(this).apply { setImageBitmap(Ui.avatar(this@CallActivity, c, dp(52), Ui.white(0.92f), tone.blobs[1])) }, LinearLayout.LayoutParams(dp(52), dp(52)))
    val hc = col().apply { setPadding(dp(12), 0, 0, 0) }
    hc.addView(heavy(20f).apply { text = c.title; maxLines = 1; ellipsize = TextUtils.TruncateAt.END; letterSpacing = -0.02f })
    hc.addView(med(13f, Ui.white(0.75f)).apply { text = listOfNotNull(c.relation, c.role).joinToString(" · ").ifBlank { if (c.known) CallerInfo.pretty(c.number) else "Not in your contacts" }; maxLines = 1; ellipsize = TextUtils.TruncateAt.END }, lp(top = dp(3)))
    head.addView(hc, weight())
    ended.addView(head, lp(-1, top = dp(34)))

    val endFmt = SimpleDateFormat("h:mm a", Locale.ENGLISH).format(e.endedAt).lowercase(Locale.ENGLISH)
    ended.addView(text(if (talked) 88f else 60f, Ui.WHITE, Ui.black(this)).apply { text = if (talked) Ui.duration(e.endedAt - e.connectedAt) else if (e.incoming) "Missed" else "No answer"; letterSpacing = -0.05f }, lp(top = dp(28)))
    ended.addView(semi(15f, Ui.white(0.8f)).apply { text = if (talked) "talked · today, $endFmt" else "today, $endFmt" }, lp(top = dp(6)))
    val chipCol = col()
    ended.addView(chipCol, lp(-1, top = dp(16)))
    Thread {
      val s = CallStats.of(applicationContext, e.number)
      ui.post {
        val month = s.since(CallStats.startOfMonth())
        val includes = month.firstOrNull()?.let { kotlin.math.abs(it.date - (if (e.connectedAt > 0) e.connectedAt else e.endedAt)) < 120_000 } ?: false
        val n = month.size + if (includes) 0 else 1
        val nth = when { n % 100 in 11..13 -> "${n}th"; n % 10 == 1 -> "${n}st"; n % 10 == 2 -> "${n}nd"; n % 10 == 3 -> "${n}rd"; else -> "${n}th" }
        chipCol.addView(chip("bars", "$nth call", "this month", null), LinearLayout.LayoutParams(-2, dp(36)))
        val week = s.since(System.currentTimeMillis() - 7 * 86_400_000L)
        val len = (e.endedAt - e.connectedAt) / 1000
        if (talked && week.size > 1 && week.all { it.duration <= len + 1 }) chipCol.addView(chip("clock", "Longest", "this week", null), LinearLayout.LayoutParams(-2, dp(36)).apply { topMargin = dp(8) })
      }
    }.start()

    ended.addView(View(this), LinearLayout.LayoutParams(-1, 0, 1f))

    // quick note, kept in FinTrack
    val note = row().apply { setPadding(dp(16), 0, dp(8), 0); background = Ui.glass(this@CallActivity, dp(18f).toFloat()) }
    note.addView(ImageView(this).apply { setImageDrawable(Ui.icon(this@CallActivity, "note", Ui.white(0.75f))) }, LinearLayout.LayoutParams(dp(19), dp(19)))
    val input = EditText(this).apply {
      hint = if (talked) "What did you talk about?" else "Add a note"; setHintTextColor(Ui.white(0.55f)); setTextColor(Ui.WHITE); background = null
      typeface = Ui.med(this@CallActivity); setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f); isSingleLine = true; imeOptions = EditorInfo.IME_ACTION_DONE
      setPadding(dp(10), 0, dp(6), 0)
      setOnFocusChangeListener { _, f -> if (f) stopClosing() }
    }
    note.addView(input, LinearLayout.LayoutParams(0, dp(54), 1f))
    lateinit var save: TextView
    val doSave = {
      val t = input.text.toString().trim()
      if (t.isNotEmpty()) {
        val app = applicationContext
        Thread { if (!ContactBook.noteAfterCall(app, e.number, t)) Pending.addNote(app, e.number, t) }.start()
        input.setText(""); input.hint = "Saved to ${c.title.substringBefore(' ')}"; input.clearFocus()
        (getSystemService(Context.INPUT_METHOD_SERVICE) as InputMethodManager).hideSoftInputFromWindow(input.windowToken, 0)
        save.text = "Saved"
      }
    }
    save = pill("Save") { doSave() }
    input.setOnEditorActionListener { _, _, _ -> doSave(); true }
    note.addView(save, LinearLayout.LayoutParams(-2, dp(38)))
    ended.addView(note, lp(-1, dp(54)))

    val tiles = row()
    val tileList = mutableListOf(Triple("handset", "Call back", Ui.GREEN) to { place(e.number) },
      Triple("bubble", "Message", 0xFF3B82F6.toInt()) to { open(Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:${e.number}"))) })
    tileList += if (c.known) Triple("wa", "WhatsApp", 0xFF25D366.toInt()) to { whatsapp(e.number) }
      else Triple("save", "Save", 0xFFA78BFA.toInt()) to { open(Intent(ContactsContract.Intents.Insert.ACTION).setType(ContactsContract.RawContacts.CONTENT_TYPE).putExtra(ContactsContract.Intents.Insert.PHONE, e.number)) }
    tileList.forEachIndexed { i, (t, f) ->
      val (ic, l, tint) = t
      tiles.addView(col().apply {
        setPadding(dp(14), dp(14), dp(14), dp(14)); background = Ui.glass(this@CallActivity, dp(20f).toFloat())
        addView(FrameLayout(context).apply { background = Ui.oval(tint); addView(img(ic, 19, Ui.PURE)) }, LinearLayout.LayoutParams(dp(38), dp(38)))
        addView(bold(13.5f).apply { text = l; maxLines = 1 }, lp(top = dp(14)))
        tapping(this) { stopClosing(); f() }
      }, LinearLayout.LayoutParams(0, -2, 1f).apply { if (i > 0) leftMargin = dp(10) })
    }
    ended.addView(tiles, lp(-1, top = dp(12)))
    ended.addView(heavy(15f).apply {
      text = "Done"; gravity = Gravity.CENTER; background = Ui.round(Ui.white(0.16f), dp(18f).toFloat()); tapping(this) { finish() }
    }, lp(-1, dp(52), top = dp(14)))

    val track = FrameLayout(this).apply { background = Ui.round(Ui.white(0.15f), dp(2f).toFloat()) }
    val fill = View(this).apply { background = Ui.round(Ui.white(0.6f), dp(2f).toFloat()); pivotX = 0f }
    track.addView(fill, FrameLayout.LayoutParams(-1, -1))
    ended.addView(track, lp(-1, dp(3), top = dp(12)))
    val hint = med(11f, Ui.white(0.5f)).apply { text = "Closes by itself in a few seconds"; gravity = Gravity.CENTER }
    ended.addView(hint, lp(-1, top = dp(6)))
    val wait = if (talked) 8000L else 5000L
    fill.scaleX = 1f
    val anim = ObjectAnimator.ofFloat(fill, View.SCALE_X, 1f, 0f).apply { duration = wait; start() }
    closing = Runnable { finish() }.also { ui.postDelayed(it, wait) }
    stopper = { anim.cancel(); track.visibility = View.GONE; hint.visibility = View.GONE }
  }

  private var stopper: (() -> Unit)? = null
  private fun stopClosing() { closing?.let { ui.removeCallbacks(it) }; closing = null; stopper?.invoke(); stopper = null }

  private fun open(i: Intent) { runCatching { startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }; finish() }
  private fun whatsapp(n: String) {
    var d = n.filter { it.isDigit() }
    if (d.length == 10) d = "91$d"
    open(Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/$d")))
  }

  private fun pulseOn(on: Boolean) {
    if (on && pulse.isNotEmpty()) return
    pulse.forEach { it.cancel() }; pulse = emptyList()
    listOf(ring1, ring2).forEach { it.scaleX = 1f; it.scaleY = 1f; it.alpha = 0f }
    if (!on) return
    pulse = listOf(ring1 to 0L, ring2 to 700L).map { (v, delay) ->
      ObjectAnimator.ofPropertyValuesHolder(v, PropertyValuesHolder.ofFloat(View.SCALE_X, 1f, 1.6f), PropertyValuesHolder.ofFloat(View.SCALE_Y, 1f, 1.6f), PropertyValuesHolder.ofFloat(View.ALPHA, 1f, 0f)).apply {
        duration = 1400; startDelay = delay; repeatCount = ValueAnimator.INFINITE; start()
      }
    }
  }

  private fun proximity(on: Boolean) {
    val w = prox ?: return
    runCatching { if (on && !w.isHeld) w.acquire(3 * 60 * 60 * 1000L) else if (!on && w.isHeld) w.release() }
  }

  @SuppressLint("MissingPermission")
  private fun place(n: String) {
    if (checkSelfPermission(Manifest.permission.CALL_PHONE) != PackageManager.PERMISSION_GRANTED) return
    runCatching { getSystemService(TelecomManager::class.java)!!.placeCall(Uri.fromParts("tel", n, null), Bundle()) }
  }

  // Bars for the calls chart: count above, label below.
  @SuppressLint("ViewConstructor")
  class Bars(ctx: Context, private val values: IntArray, private val labels: Array<String>, private val colors: IntArray) : View(ctx) {
    private val p = Paint(Paint.ANTI_ALIAS_FLAG)
    private val num = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Ui.white(0.85f); textAlign = Paint.Align.CENTER; typeface = Ui.bold(ctx); textSize = Ui.dp(ctx, 11f).toFloat() }
    private val lab = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Ui.white(0.55f); textAlign = Paint.Align.CENTER; typeface = Ui.med(ctx); textSize = Ui.dp(ctx, 10.5f).toFloat() }
    override fun onDraw(c: Canvas) {
      val n = values.size; if (n == 0) return
      val gap = Ui.dp(context, if (n > 6) 5f else 10f).toFloat()
      val bw = (width - gap * (n - 1)) / n
      val labH = Ui.dp(context, 16f).toFloat(); val numH = Ui.dp(context, 16f).toFloat()
      val maxH = height - labH - numH
      val max = maxOf(1, values.maxOrNull() ?: 1)
      val r = Ui.dp(context, 7f).toFloat()
      for (i in 0 until n) {
        val x = i * (bw + gap)
        val v = values[i]
        val h = if (v == 0) Ui.dp(context, 4f).toFloat() else maxOf(Ui.dp(context, 12f).toFloat(), maxH * v / max)
        val top = height - labH - h
        p.shader = if (v == 0) null else LinearGradient(0f, top, 0f, top + h, colors[0], colors[1], Shader.TileMode.CLAMP)
        p.color = if (v == 0) Ui.white(0.15f) else Ui.WHITE
        c.drawRoundRect(RectF(x, top, x + bw, top + h), r, r, p)
        if (v > 0) c.drawText("$v", x + bw / 2, top - Ui.dp(context, 5f), num)
        c.drawText(labels[i], x + bw / 2, height.toFloat() - Ui.dp(context, 2f), lab)
      }
    }
  }
}
