package expo.modules.finreader

import android.Manifest
import android.content.ContentProviderOperation
import android.content.ContentUris
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.provider.CallLog
import android.provider.ContactsContract
import android.provider.ContactsContract.CommonDataKinds.Email
import android.provider.ContactsContract.CommonDataKinds.Organization
import android.provider.ContactsContract.CommonDataKinds.Phone
import android.provider.ContactsContract.CommonDataKinds.StructuredName
import java.io.File
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// Reads bank SMS from the inbox and the text of statement PDFs, on the phone only.
// Nothing here talks to the network.
class FinReaderModule : Module() {
  private fun ctx(): Context = appContext.reactContext ?: throw CodedException("E_CONTEXT", "No Android context", null)
  private fun has(p: String) = ctx().checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED
  private fun need(p: String) { if (!has(p)) throw CodedException("E_PERMISSION", "Permission not granted: $p", null) }
  private fun declared(p: String): Boolean = try {
    val c = ctx()
    c.packageManager.getPackageInfo(c.packageName, PackageManager.GET_PERMISSIONS).requestedPermissions?.contains(p) == true
  } catch (e: Exception) { false }

  private fun startIntent(i: Intent) {
    val act = appContext.currentActivity
    if (act != null) act.startActivity(i) else { i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); ctx().startActivity(i) }
  }

  private fun rawIds(contactId: String): List<Long> {
    val out = ArrayList<Long>()
    ctx().contentResolver.query(
      ContactsContract.RawContacts.CONTENT_URI, arrayOf(ContactsContract.RawContacts._ID),
      "${ContactsContract.RawContacts.CONTACT_ID}=? AND ${ContactsContract.RawContacts.DELETED}=0", arrayOf(contactId), null
    )?.use { c -> while (c.moveToNext()) out.add(c.getLong(0)) }
    return out
  }

  private fun applyOps(ops: ArrayList<ContentProviderOperation>): Int {
    var n = 0
    ops.chunked(200).forEach { part -> ctx().contentResolver.applyBatch(ContactsContract.AUTHORITY, ArrayList(part)).forEach { n += it.count ?: 1 } }
    return n
  }

  override fun definition() = ModuleDefinition {
    Name("FinReader")

    /* ---------- Contacts and calls ---------- */

    // The "-sms" build also lists READ_CALL_LOG, for the Recents list.
    Function("callLogDeclared") { declared(Manifest.permission.READ_CALL_LOG) }

    // Every contact with its numbers, organization, relation, nickname, note and labels, A to Z,
    // plus the labels (groups) and accounts. `main` is the Google account FinTrack writes to.
    AsyncFunction("contacts") { main: String ->
      need(Manifest.permission.READ_CONTACTS)
      ContactBook.readAll(ctx(), main.ifBlank { null })
    }

    // Recent calls, newest first.
    AsyncFunction("callLog") { limit: Int ->
      need(Manifest.permission.READ_CALL_LOG)
      val out = ArrayList<Map<String, Any>>()
      ctx().contentResolver.query(
        CallLog.Calls.CONTENT_URI,
        arrayOf(CallLog.Calls._ID, CallLog.Calls.NUMBER, CallLog.Calls.CACHED_NAME, CallLog.Calls.TYPE, CallLog.Calls.DATE, CallLog.Calls.DURATION),
        null, null, CallLog.Calls.DATE + " DESC"
      )?.use { c ->
        while (c.moveToNext() && out.size < limit) {
          val type = when (c.getInt(3)) {
            CallLog.Calls.INCOMING_TYPE -> "in"; CallLog.Calls.OUTGOING_TYPE -> "out"; CallLog.Calls.MISSED_TYPE -> "missed"
            CallLog.Calls.REJECTED_TYPE -> "rejected"; CallLog.Calls.BLOCKED_TYPE -> "blocked"; else -> "other"
          }
          out.add(mapOf("id" to c.getLong(0).toString(), "number" to (c.getString(1) ?: ""), "name" to (c.getString(2) ?: ""), "type" to type, "date" to c.getLong(4).toDouble(), "duration" to c.getLong(5).toDouble()))
        }
      }
      out
    }

    // FinTrack as the phone's Phone app (call screens, dial pad, blocking).
    Function("phoneApp") { mapOf("supported" to (android.os.Build.VERSION.SDK_INT >= 26), "isDefault" to PhoneApp.isDefault(ctx()), "canBlock" to PhoneApp.canBlock(ctx()), "fullScreen" to PhoneApp.fullScreenAllowed(ctx()), "notifications" to PhoneApp.notificationsAllowed(ctx())) }
    Function("clearMissed") { MissedCalls.clear(ctx(), null) }
    Function("openFullScreenSettings") { runCatching { startIntent(PhoneApp.fullScreenSettings(ctx())) }.isSuccess }
    Function("askPhoneApp") {
      val i = PhoneApp.requestIntent(ctx())
      val act = appContext.currentActivity
      if (i == null || act == null) false else { act.startActivityForResult(i, 4721); true }
    }
    Function("openDefaultApps") { startIntent(PhoneApp.settingsIntent()) }
    Function("sims") { PhoneApp.sims(ctx()) }
    Function("placeCall") { number: String, sim: String? -> PhoneApp.place(ctx(), number, sim) }
    Function("videoCall") { number: String -> PhoneApp.place(ctx(), number, null, true) }
    Function("blockNumber") { number: String -> PhoneApp.block(ctx(), number) }
    Function("unblockNumber") { number: String -> PhoneApp.unblock(ctx(), number) }
    AsyncFunction("blockedNumbers") { PhoneApp.blocked(ctx()) }
    Function("setCallerInfo") { _: String -> PhoneApp.dropOldCallerInfo(ctx()) }
    Function("takePending") { Pending.take(ctx()) ?: "" }
    Function("takeCallNotes") { Pending.takeNotes(ctx()) }

    // Calls straight away when CALL_PHONE is allowed, else opens the dialer with the number in.
    Function("call") { number: String ->
      val direct = has(Manifest.permission.CALL_PHONE)
      startIntent(Intent(if (direct) Intent.ACTION_CALL else Intent.ACTION_DIAL, Uri.parse("tel:" + Uri.encode(number))))
      direct
    }

    // The phone's own contact screen, to view or edit every field.
    Function("openContact") { id: String, edit: Boolean ->
      val uri = ContentUris.withAppendedId(ContactsContract.Contacts.CONTENT_URI, id.toLong())
      val i = if (edit) Intent(Intent.ACTION_EDIT).setDataAndType(uri, ContactsContract.Contacts.CONTENT_ITEM_TYPE).putExtra("finishActivityOnSaveCompleted", true) else Intent(Intent.ACTION_VIEW, uri)
      startIntent(i)
    }

    Function("newContact") { name: String, phone: String ->
      val i = Intent(Intent.ACTION_INSERT, ContactsContract.Contacts.CONTENT_URI)
      if (name.isNotEmpty()) i.putExtra(ContactsContract.Intents.Insert.NAME, name)
      if (phone.isNotEmpty()) i.putExtra(ContactsContract.Intents.Insert.PHONE, phone)
      startIntent(i)
    }

    // All writes below change only the main Google account's copy of a contact.
    AsyncFunction("setStarred") { id: String, starred: Boolean, main: String ->
      need(Manifest.permission.WRITE_CONTACTS)
      ContactBook.star(ctx(), id, starred, main)
    }
    Function("setMainAccount") { v: String -> ContactBook.setMain(ctx(), v) }
    AsyncFunction("saveContact") { json: String, main: String ->
      need(Manifest.permission.WRITE_CONTACTS)
      ContactBook.save(ctx(), json, main)
    }
    AsyncFunction("appendNote") { id: String, text: String, main: String ->
      need(Manifest.permission.WRITE_CONTACTS)
      ContactBook.appendNote(ctx(), id, text, main)
    }
    AsyncFunction("setGroup") { ids: List<String>, title: String, on: Boolean, main: String ->
      need(Manifest.permission.WRITE_CONTACTS)
      ContactBook.setGroup(ctx(), ids, title, on, main)
    }
    AsyncFunction("renameFolder") { from: String, to: String, main: String ->
      need(Manifest.permission.WRITE_CONTACTS)
      ContactBook.renameFolder(ctx(), from, to, main)
    }
    AsyncFunction("deleteFolder") { title: String, main: String ->
      need(Manifest.permission.WRITE_CONTACTS)
      ContactBook.deleteFolder(ctx(), title, main)
    }

    // Saves the chosen contacts as one .vcf file in the app's files, before deleting or renaming them.
    AsyncFunction("backupVcf") { lookups: List<String> ->
      need(Manifest.permission.READ_CONTACTS)
      val f = File(ctx().filesDir, "contacts-backup-${System.currentTimeMillis()}.vcf")
      f.outputStream().use { out ->
        lookups.chunked(100).forEach { part ->
          val uri = Uri.withAppendedPath(ContactsContract.Contacts.CONTENT_MULTI_VCARD_URI, Uri.encode(part.joinToString(":")))
          ctx().contentResolver.openAssetFileDescriptor(uri, "r")?.use { afd -> afd.createInputStream().use { it.copyTo(out) } }
        }
      }
      "file://" + f.absolutePath
    }

    AsyncFunction("deleteContacts") { ids: List<String>, main: String ->
      need(Manifest.permission.WRITE_CONTACTS)
      ContactBook.delete(ctx(), ids, main)
    }

    // New names, split into first and last name. Only the main account's copy is renamed.
    AsyncFunction("renameContacts") { ids: List<String>, names: List<String>, given: List<String>, family: List<String>, main: String ->
      need(Manifest.permission.WRITE_CONTACTS)
      ContactBook.rename(ctx(), ids, names, given, family, main)
    }

    // Joins several contacts into one, the same way the phone's own "Link" or "Merge" does.
    AsyncFunction("joinContacts") { ids: List<String> ->
      need(Manifest.permission.WRITE_CONTACTS)
      val raws = ids.flatMap { rawIds(it) }.distinct()
      if (raws.size < 2) return@AsyncFunction 0
      val ops = ArrayList<ContentProviderOperation>()
      raws.drop(1).forEach { r ->
        ops.add(ContentProviderOperation.newUpdate(ContactsContract.AggregationExceptions.CONTENT_URI)
          .withValue(ContactsContract.AggregationExceptions.TYPE, ContactsContract.AggregationExceptions.TYPE_KEEP_TOGETHER)
          .withValue(ContactsContract.AggregationExceptions.RAW_CONTACT_ID1, raws[0])
          .withValue(ContactsContract.AggregationExceptions.RAW_CONTACT_ID2, r).build())
      }
      applyOps(ops)
    }

    // True only in the build that lists READ_SMS in its manifest (the separate "-sms" APK).
    Function("smsDeclared") {
      val ctx = appContext.reactContext ?: return@Function false
      try {
        val info = ctx.packageManager.getPackageInfo(ctx.packageName, PackageManager.GET_PERMISSIONS)
        info.requestedPermissions?.contains(Manifest.permission.READ_SMS) == true
      } catch (e: Exception) {
        false
      }
    }

    Function("hasSmsPermission") {
      val ctx = appContext.reactContext ?: return@Function false
      ctx.checkSelfPermission(Manifest.permission.READ_SMS) == PackageManager.PERMISSION_GRANTED
    }

    // Inbox messages received at or after `since` (epoch ms), newest first.
    AsyncFunction("readSms") { since: Double, limit: Int ->
      val ctx = appContext.reactContext ?: throw CodedException("E_CONTEXT", "No Android context", null)
      if (ctx.checkSelfPermission(Manifest.permission.READ_SMS) != PackageManager.PERMISSION_GRANTED) {
        throw CodedException("E_PERMISSION", "SMS permission not granted", null)
      }
      val out = ArrayList<Map<String, Any>>()
      val cursor = ctx.contentResolver.query(
        Uri.parse("content://sms/inbox"),
        arrayOf("_id", "address", "body", "date"),
        "date >= ?",
        arrayOf(since.toLong().toString()),
        "date DESC"
      )
      cursor?.use { c ->
        val iId = c.getColumnIndex("_id")
        val iAddr = c.getColumnIndex("address")
        val iBody = c.getColumnIndex("body")
        val iDate = c.getColumnIndex("date")
        while (c.moveToNext() && out.size < limit) {
          out.add(mapOf(
            "id" to (c.getString(iId) ?: ""),
            "address" to (c.getString(iAddr) ?: ""),
            "body" to (c.getString(iBody) ?: ""),
            "date" to c.getLong(iDate).toDouble()
          ))
        }
      }
      out
    }

    // Renders each page of a PDF and reads it with on-device OCR. Returns, per page, the text
    // lines with their position so a statement's rows can be put back together.
    AsyncFunction("pdfLines") { uri: String, maxPages: Int ->
      val ctx = appContext.reactContext ?: throw CodedException("E_CONTEXT", "No Android context", null)
      val pfd = ctx.contentResolver.openFileDescriptor(Uri.parse(uri), "r")
        ?: throw CodedException("E_OPEN", "Could not open the file", null)
      val renderer = try {
        PdfRenderer(pfd)
      } catch (e: SecurityException) {
        pfd.close()
        throw CodedException("E_PASSWORD", "This PDF is password protected", e)
      } catch (e: Exception) {
        pfd.close()
        throw CodedException("E_PDF", e.message ?: "Not a readable PDF", e)
      }
      val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
      val pages = ArrayList<Map<String, Any>>()
      try {
        val n = minOf(renderer.pageCount, maxPages)
        for (p in 0 until n) {
          val page = renderer.openPage(p)
          val scale = 2.4f
          val w = (page.width * scale).toInt()
          val h = (page.height * scale).toInt()
          val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
          bmp.eraseColor(Color.WHITE)
          page.render(bmp, null, null, PdfRenderer.Page.RENDER_MODE_FOR_PRINT)
          page.close()
          val result = Tasks.await(recognizer.process(InputImage.fromBitmap(bmp, 0)))
          val lines = ArrayList<Map<String, Any>>()
          for (block in result.textBlocks) for (line in block.lines) {
            val box = line.boundingBox ?: continue
            lines.add(mapOf(
              "text" to line.text,
              "x" to box.left.toDouble() / w,
              "y" to box.top.toDouble() / h,
              "r" to box.right.toDouble() / w,
              "h" to box.height().toDouble() / h
            ))
          }
          bmp.recycle()
          pages.add(mapOf("page" to p + 1, "lines" to lines))
        }
      } finally {
        renderer.close()
        pfd.close()
        recognizer.close()
      }
      pages
    }
  }
}
