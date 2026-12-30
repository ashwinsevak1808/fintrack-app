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

    // Every contact with its numbers, emails and company, A to Z.
    AsyncFunction("contacts") {
      need(Manifest.permission.READ_CONTACTS)
      val cr = ctx().contentResolver
      val byId = LinkedHashMap<Long, MutableMap<String, Any>>()
      val phones = HashMap<Long, ArrayList<Map<String, String>>>()
      val seen = HashMap<Long, HashSet<String>>()
      val emails = HashMap<Long, ArrayList<String>>()
      cr.query(
        ContactsContract.Contacts.CONTENT_URI,
        arrayOf(ContactsContract.Contacts._ID, ContactsContract.Contacts.LOOKUP_KEY, ContactsContract.Contacts.DISPLAY_NAME_PRIMARY, ContactsContract.Contacts.STARRED, ContactsContract.Contacts.PHOTO_THUMBNAIL_URI),
        null, null, ContactsContract.Contacts.DISPLAY_NAME_PRIMARY + " COLLATE LOCALIZED ASC"
      )?.use { c ->
        while (c.moveToNext()) {
          val id = c.getLong(0)
          val m = mutableMapOf<String, Any>("id" to id.toString(), "lookup" to (c.getString(1) ?: id.toString()), "name" to (c.getString(2) ?: ""), "starred" to (c.getInt(3) == 1))
          c.getString(4)?.let { m["photo"] = it }
          byId[id] = m
        }
      }
      cr.query(
        ContactsContract.Data.CONTENT_URI,
        arrayOf(ContactsContract.Data.CONTACT_ID, ContactsContract.Data.MIMETYPE, ContactsContract.Data.DATA1, ContactsContract.Data.DATA2, ContactsContract.Data.DATA3, ContactsContract.Data.DATA4),
        "${ContactsContract.Data.MIMETYPE} IN (?,?,?)", arrayOf(Phone.CONTENT_ITEM_TYPE, Email.CONTENT_ITEM_TYPE, Organization.CONTENT_ITEM_TYPE), null
      )?.use { c ->
        while (c.moveToNext()) {
          val id = c.getLong(0)
          val m = byId[id] ?: continue
          val v = c.getString(2) ?: continue
          when (c.getString(1)) {
            Phone.CONTENT_ITEM_TYPE -> {
              val digits = v.filter { it.isDigit() }.takeLast(10)
              if (seen.getOrPut(id) { HashSet() }.add(digits)) {
                val type = if (c.isNull(3)) Phone.TYPE_OTHER else c.getInt(3)
                val label = Phone.getTypeLabel(ctx().resources, type, c.getString(4) ?: "").toString()
                phones.getOrPut(id) { ArrayList() }.add(mapOf("number" to v, "label" to label))
              }
            }
            Email.CONTENT_ITEM_TYPE -> { val l = emails.getOrPut(id) { ArrayList() }; if (!l.contains(v)) l.add(v) }
            Organization.CONTENT_ITEM_TYPE -> { m["company"] = v; val t = c.getString(5); if (t != null) m["job"] = t }
          }
        }
      }
      byId.map { (id, m) -> m["phones"] = phones[id] ?: ArrayList<Map<String, String>>(); m["emails"] = emails[id] ?: ArrayList<String>(); m }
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
    Function("phoneApp") { mapOf("supported" to (android.os.Build.VERSION.SDK_INT >= 26), "isDefault" to PhoneApp.isDefault(ctx()), "canBlock" to PhoneApp.canBlock(ctx())) }
    Function("askPhoneApp") {
      val i = PhoneApp.requestIntent(ctx())
      val act = appContext.currentActivity
      if (i == null || act == null) false else { act.startActivityForResult(i, 4721); true }
    }
    Function("openDefaultApps") { startIntent(PhoneApp.settingsIntent()) }
    Function("sims") { PhoneApp.sims(ctx()) }
    Function("placeCall") { number: String, sim: String? -> PhoneApp.place(ctx(), number, sim) }
    Function("blockNumber") { number: String -> PhoneApp.block(ctx(), number) }
    Function("unblockNumber") { number: String -> PhoneApp.unblock(ctx(), number) }
    AsyncFunction("blockedNumbers") { PhoneApp.blocked(ctx()) }
    Function("setCallerInfo") { json: String -> PhoneApp.writeCallerInfo(ctx(), json) }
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

    AsyncFunction("setStarred") { id: String, starred: Boolean ->
      need(Manifest.permission.WRITE_CONTACTS)
      val v = ContentValues().apply { put(ContactsContract.Contacts.STARRED, if (starred) 1 else 0) }
      ctx().contentResolver.update(ContentUris.withAppendedId(ContactsContract.Contacts.CONTENT_URI, id.toLong()), v, null, null)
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

    AsyncFunction("deleteContacts") { ids: List<String> ->
      need(Manifest.permission.WRITE_CONTACTS)
      val ops = ArrayList<ContentProviderOperation>()
      ids.forEach { id ->
        ops.add(ContentProviderOperation.newDelete(ContactsContract.RawContacts.CONTENT_URI).withSelection("${ContactsContract.RawContacts.CONTACT_ID}=?", arrayOf(id)).build())
      }
      applyOps(ops)
    }

    // New display names; the phone splits each into first and last name itself.
    AsyncFunction("renameContacts") { ids: List<String>, names: List<String> ->
      need(Manifest.permission.WRITE_CONTACTS)
      val ops = ArrayList<ContentProviderOperation>()
      ids.forEachIndexed { k, id ->
        val name = names.getOrNull(k)?.trim().orEmpty()
        if (name.isEmpty()) return@forEachIndexed
        rawIds(id).forEach { raw ->
          var hasRow = false
          ctx().contentResolver.query(ContactsContract.Data.CONTENT_URI, arrayOf(ContactsContract.Data._ID),
            "${ContactsContract.Data.RAW_CONTACT_ID}=? AND ${ContactsContract.Data.MIMETYPE}=?", arrayOf(raw.toString(), StructuredName.CONTENT_ITEM_TYPE), null
          )?.use { hasRow = it.count > 0 }
          if (hasRow) {
            ops.add(ContentProviderOperation.newUpdate(ContactsContract.Data.CONTENT_URI)
              .withSelection("${ContactsContract.Data.RAW_CONTACT_ID}=? AND ${ContactsContract.Data.MIMETYPE}=?", arrayOf(raw.toString(), StructuredName.CONTENT_ITEM_TYPE))
              .withValue(StructuredName.DISPLAY_NAME, name)
              .withValue(StructuredName.GIVEN_NAME, null).withValue(StructuredName.MIDDLE_NAME, null).withValue(StructuredName.FAMILY_NAME, null)
              .withValue(StructuredName.PREFIX, null).withValue(StructuredName.SUFFIX, null)
              .build())
          } else {
            ops.add(ContentProviderOperation.newInsert(ContactsContract.Data.CONTENT_URI)
              .withValue(ContactsContract.Data.RAW_CONTACT_ID, raw).withValue(ContactsContract.Data.MIMETYPE, StructuredName.CONTENT_ITEM_TYPE)
              .withValue(StructuredName.DISPLAY_NAME, name).build())
          }
        }
      }
      applyOps(ops)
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
