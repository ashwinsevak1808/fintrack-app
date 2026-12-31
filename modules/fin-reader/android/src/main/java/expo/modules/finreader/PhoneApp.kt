package expo.modules.finreader

import android.Manifest
import android.annotation.SuppressLint
import android.app.role.RoleManager
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.BlockedNumberContract
import android.provider.Settings
import android.telecom.TelecomManager
import java.io.File

// FinTrack as the phone's Phone app: asking for it, SIMs, placing calls, blocking, caller details.
object PhoneApp {
  private fun tm(ctx: Context) = ctx.getSystemService(Context.TELECOM_SERVICE) as TelecomManager

  fun isDefault(ctx: Context): Boolean = runCatching { tm(ctx).defaultDialerPackage == ctx.packageName }.getOrDefault(false)

  // Android 14+ lets people turn off "full-screen notifications" per app; calls then only show a banner when locked.
  fun fullScreenAllowed(ctx: Context): Boolean = if (Build.VERSION.SDK_INT >= 34) runCatching { ctx.getSystemService(android.app.NotificationManager::class.java)!!.canUseFullScreenIntent() }.getOrDefault(true) else true
  fun notificationsAllowed(ctx: Context): Boolean = runCatching { ctx.getSystemService(android.app.NotificationManager::class.java)!!.areNotificationsEnabled() }.getOrDefault(true)
  fun fullScreenSettings(ctx: Context): Intent =
    if (Build.VERSION.SDK_INT >= 34) Intent(android.provider.Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, android.net.Uri.parse("package:" + ctx.packageName))
    else Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, ctx.packageName)

  fun requestIntent(ctx: Context): Intent? {
    if (Build.VERSION.SDK_INT >= 29) {
      val rm = ctx.getSystemService(RoleManager::class.java) ?: return null
      if (!rm.isRoleAvailable(RoleManager.ROLE_DIALER)) return null
      return rm.createRequestRoleIntent(RoleManager.ROLE_DIALER)
    }
    return Intent(TelecomManager.ACTION_CHANGE_DEFAULT_DIALER).putExtra(TelecomManager.EXTRA_CHANGE_DEFAULT_DIALER_PACKAGE_NAME, ctx.packageName)
  }

  fun settingsIntent(): Intent = Intent(Settings.ACTION_MANAGE_DEFAULT_APPS_SETTINGS)

  @SuppressLint("MissingPermission")
  fun sims(ctx: Context): List<Map<String, String>> {
    if (ctx.checkSelfPermission(Manifest.permission.READ_PHONE_STATE) != PackageManager.PERMISSION_GRANTED) return emptyList()
    return runCatching {
      val t = tm(ctx)
      t.callCapablePhoneAccounts.mapIndexed { i, h ->
        val a = t.getPhoneAccount(h)
        mapOf("id" to h.id, "label" to (a?.label?.toString()?.ifBlank { null } ?: "SIM ${i + 1}"), "slot" to "SIM ${i + 1}")
      }
    }.getOrDefault(emptyList())
  }

  @SuppressLint("MissingPermission")
  fun place(ctx: Context, number: String, sim: String?, video: Boolean = false): Boolean {
    if (ctx.checkSelfPermission(Manifest.permission.CALL_PHONE) != PackageManager.PERMISSION_GRANTED) return false
    val extras = Bundle()
    if (!sim.isNullOrBlank() && ctx.checkSelfPermission(Manifest.permission.READ_PHONE_STATE) == PackageManager.PERMISSION_GRANTED) {
      runCatching { tm(ctx).callCapablePhoneAccounts.firstOrNull { it.id == sim } }.getOrNull()?.let { extras.putParcelable(TelecomManager.EXTRA_PHONE_ACCOUNT_HANDLE, it) }
    }
    if (video) extras.putInt(TelecomManager.EXTRA_START_CALL_WITH_VIDEO_STATE, android.telecom.VideoProfile.STATE_BIDIRECTIONAL)
    return runCatching { tm(ctx).placeCall(Uri.fromParts("tel", number, null), extras); true }.getOrDefault(false)
  }

  fun canBlock(ctx: Context): Boolean = runCatching { BlockedNumberContract.canCurrentUserBlockNumbers(ctx) && isDefault(ctx) }.getOrDefault(false)

  fun block(ctx: Context, number: String): Boolean = runCatching {
    ctx.contentResolver.insert(BlockedNumberContract.BlockedNumbers.CONTENT_URI, ContentValues().apply { put(BlockedNumberContract.BlockedNumbers.COLUMN_ORIGINAL_NUMBER, number) }) != null
  }.getOrDefault(false)

  fun unblock(ctx: Context, number: String): Boolean = runCatching { BlockedNumberContract.unblock(ctx, number) > 0 }.getOrDefault(false)

  fun blocked(ctx: Context): List<String> = runCatching {
    val out = ArrayList<String>()
    ctx.contentResolver.query(BlockedNumberContract.BlockedNumbers.CONTENT_URI, arrayOf(BlockedNumberContract.BlockedNumbers.COLUMN_ORIGINAL_NUMBER), null, null, null)?.use { c ->
      while (c.moveToNext()) c.getString(0)?.let { out.add(it) }
    }
    out as List<String>
  }.getOrDefault(emptyList())

  // Older builds kept caller details in a file; the call screen now reads the phone's contacts.
  fun dropOldCallerInfo(ctx: Context) { runCatching { File(ctx.filesDir, "caller-info.json").delete() } }
}
