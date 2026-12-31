package expo.modules.finreader

import android.content.ContentProviderOperation
import android.content.ContentResolver
import android.content.ContentUris
import android.content.ContentValues
import android.content.Context
import android.provider.ContactsContract
import android.provider.ContactsContract.CommonDataKinds.Email
import android.provider.ContactsContract.CommonDataKinds.GroupMembership
import android.provider.ContactsContract.CommonDataKinds.Nickname
import android.provider.ContactsContract.CommonDataKinds.Note
import android.provider.ContactsContract.CommonDataKinds.Organization
import android.provider.ContactsContract.CommonDataKinds.Phone
import android.provider.ContactsContract.CommonDataKinds.Relation
import android.provider.ContactsContract.CommonDataKinds.StructuredName
import android.provider.ContactsContract.Data
import android.provider.ContactsContract.Groups
import android.provider.ContactsContract.RawContacts
import org.json.JSONArray
import org.json.JSONObject

// The phone's contacts, read and written the way they are kept in the Google account:
// name parts, phones, organization (company + title), a custom relation, nickname, note,
// starred, and Google labels as groups ("Work / Idealake" is a folder inside "Work").
//
// Writes only ever touch raw contacts and groups of the one main Google account the user picked.
// Other accounts (for example one shared with family) are read but never changed.
// WhatsApp and Meet keep their own linked copies; their rows are ignored.
object ContactBook {
  const val GOOGLE = "com.google"
  val LINKED_APPS = setOf("com.whatsapp", "com.google.android.apps.tachyon")
  private val HIDDEN_GROUPS = setOf("My Contacts", "Starred in Android")
  private val MANAGED = arrayOf(StructuredName.CONTENT_ITEM_TYPE, Phone.CONTENT_ITEM_TYPE, Organization.CONTENT_ITEM_TYPE, Nickname.CONTENT_ITEM_TYPE, Note.CONTENT_ITEM_TYPE, GroupMembership.CONTENT_ITEM_TYPE)

  class Raw(val id: Long, val contact: Long, val account: String?, val type: String?, val starred: Boolean) {
    val linkedApp get() = type in LINKED_APPS
    fun isMain(main: String?) = main != null && type == GOOGLE && account == main
  }
  class Group(val id: Long, val title: String, val account: String?, val type: String?, val system: String?) {
    val hidden get() = system == "Contacts" || title in HIDDEN_GROUPS
  }

  /* ---------------- reading ---------------- */

  fun raws(cr: ContentResolver, contactId: Long? = null): List<Raw> {
    val out = ArrayList<Raw>()
    val sel = "${RawContacts.DELETED}=0" + if (contactId != null) " AND ${RawContacts.CONTACT_ID}=?" else ""
    cr.query(RawContacts.CONTENT_URI, arrayOf(RawContacts._ID, RawContacts.CONTACT_ID, RawContacts.ACCOUNT_NAME, RawContacts.ACCOUNT_TYPE, RawContacts.STARRED),
      sel, contactId?.let { arrayOf(it.toString()) }, null)?.use { c ->
      while (c.moveToNext()) out.add(Raw(c.getLong(0), c.getLong(1), c.getString(2), c.getString(3), c.getInt(4) == 1))
    }
    return out
  }

  fun groups(cr: ContentResolver): List<Group> {
    val out = ArrayList<Group>()
    cr.query(Groups.CONTENT_URI, arrayOf(Groups._ID, Groups.TITLE, Groups.ACCOUNT_NAME, Groups.ACCOUNT_TYPE, Groups.SYSTEM_ID), "${Groups.DELETED}=0", null, null)?.use { c ->
      while (c.moveToNext()) out.add(Group(c.getLong(0), (c.getString(1) ?: "").trim(), c.getString(2), c.getString(3), c.getString(4)))
    }
    return out
  }

  // Everything one contact holds, gathered from its raw contacts. Rows from the main account win.
  class Info {
    var given: String? = null; var family: String? = null
    var display: String? = null; var displayMine = false
    val phones = ArrayList<Map<String, Any>>()
    val emails = ArrayList<String>()
    var company: String? = null; var title: String? = null
    var relation: String? = null; var nickname: String? = null; var note: String? = null
    val groups = LinkedHashSet<Long>()
    private val seen = HashSet<String>()
    private val rank = HashMap<String, Int>()
    // Lower rank wins: 0 = main account, 1 = anything else.
    fun take(key: String, r: Int): Boolean { val o = rank[key]; if (o != null && o <= r) return false; rank[key] = r; return true }
    fun phone(number: String, type: Int, label: String?, shown: String) {
      val d = number.filter { it.isDigit() }.takeLast(10)
      if (d.isEmpty() || !seen.add(d)) return
      phones.add(mapOf("number" to number, "type" to type, "custom" to (label ?: ""), "label" to shown))
    }
  }

  private fun fill(ctx: Context, cr: ContentResolver, sel: String, args: Array<String>?, rawById: Map<Long, Raw>, main: String?, into: (Long) -> Info?) {
    cr.query(Data.CONTENT_URI, arrayOf(Data.RAW_CONTACT_ID, Data.MIMETYPE, Data.DATA1, Data.DATA2, Data.DATA3, Data.DATA4, Data.IS_PRIMARY), sel, args, "${Data.IS_PRIMARY} DESC, ${Data._ID} ASC")?.use { c ->
      while (c.moveToNext()) {
        val raw = rawById[c.getLong(0)] ?: continue
        if (raw.linkedApp) continue
        val info = into(raw.contact) ?: continue
        val r = if (raw.isMain(main)) 0 else 1
        val d1 = c.getString(2)?.trim()
        when (c.getString(1)) {
          StructuredName.CONTENT_ITEM_TYPE -> if (info.take("name", r)) { info.display = d1?.ifEmpty { null }; info.displayMine = r == 0; info.given = c.getString(3)?.trim()?.ifEmpty { null }; info.family = c.getString(4)?.trim()?.ifEmpty { null } }
          Phone.CONTENT_ITEM_TYPE -> if (!d1.isNullOrEmpty()) {
            val type = if (c.isNull(3)) Phone.TYPE_MOBILE else c.getInt(3)
            info.phone(d1, type, c.getString(4), Phone.getTypeLabel(ctx.resources, type, c.getString(4) ?: "").toString())
          }
          Email.CONTENT_ITEM_TYPE -> if (!d1.isNullOrEmpty() && !info.emails.contains(d1)) info.emails.add(d1)
          Organization.CONTENT_ITEM_TYPE -> {
            val title = c.getString(5)?.trim()
            if ((!d1.isNullOrEmpty() || !title.isNullOrEmpty()) && info.take("org", r)) { info.company = d1?.ifEmpty { null }; info.title = title?.ifEmpty { null } }
          }
          Relation.CONTENT_ITEM_TYPE -> {
            val type = if (c.isNull(3)) Relation.TYPE_CUSTOM else c.getInt(3)
            // Custom relations keep the label in both data1 and data3; other types use the phone's word.
            val label = if (type == Relation.TYPE_CUSTOM) (c.getString(4)?.trim()?.ifEmpty { null } ?: d1) else Relation.getTypeLabel(ctx.resources, type, "").toString()
            if (!label.isNullOrEmpty() && info.take("rel", r + if (type == Relation.TYPE_CUSTOM) 0 else 2)) info.relation = label
          }
          Nickname.CONTENT_ITEM_TYPE -> if (!d1.isNullOrEmpty() && info.take("nick", r)) info.nickname = d1
          Note.CONTENT_ITEM_TYPE -> if (!d1.isNullOrEmpty() && info.take("note", r)) info.note = d1
          GroupMembership.CONTENT_ITEM_TYPE -> if (!c.isNull(2)) info.groups.add(c.getLong(2))
        }
      }
    }
  }

  private val WANTED = arrayOf(StructuredName.CONTENT_ITEM_TYPE, Phone.CONTENT_ITEM_TYPE, Email.CONTENT_ITEM_TYPE, Organization.CONTENT_ITEM_TYPE, Relation.CONTENT_ITEM_TYPE, Nickname.CONTENT_ITEM_TYPE, Note.CONTENT_ITEM_TYPE, GroupMembership.CONTENT_ITEM_TYPE)
  private val WANTED_SEL = "${Data.MIMETYPE} IN (${WANTED.joinToString(",") { "?" }})"

  fun readAll(ctx: Context, main: String?): Map<String, Any> {
    val cr = ctx.contentResolver
    val raws = raws(cr)
    val rawById = raws.associateBy { it.id }
    val byContact = raws.groupBy { it.contact }
    val infos = HashMap<Long, Info>()
    fill(ctx, cr, WANTED_SEL, WANTED, rawById, main) { id -> infos.getOrPut(id) { Info() } }
    val out = ArrayList<Map<String, Any>>()
    cr.query(ContactsContract.Contacts.CONTENT_URI,
      arrayOf(ContactsContract.Contacts._ID, ContactsContract.Contacts.LOOKUP_KEY, ContactsContract.Contacts.DISPLAY_NAME_PRIMARY, ContactsContract.Contacts.STARRED, ContactsContract.Contacts.PHOTO_THUMBNAIL_URI, ContactsContract.Contacts.CONTACT_LAST_UPDATED_TIMESTAMP),
      null, null, ContactsContract.Contacts.DISPLAY_NAME_PRIMARY + " COLLATE LOCALIZED ASC")?.use { c ->
      while (c.moveToNext()) {
        val id = c.getLong(0)
        val mine = byContact[id].orEmpty().filter { !it.linkedApp }
        if (mine.isEmpty()) continue // only a WhatsApp or Meet copy
        val i = infos[id] ?: Info()
        val m = LinkedHashMap<String, Any>()
        // A contact in two accounts can show the other account's name; the main account's name is shown instead.
        m["id"] = id.toString(); m["lookup"] = c.getString(1) ?: id.toString(); m["name"] = (if (i.displayMine) i.display else null) ?: c.getString(2) ?: ""; m["starred"] = c.getInt(3) == 1
        c.getString(4)?.let { m["photo"] = it }
        m["updated"] = c.getLong(5).toDouble() // when it was last saved, for "Recently saved"
        m["phones"] = i.phones; m["emails"] = i.emails
        m["groups"] = i.groups.map { it.toString() }
        m["accounts"] = mine.map { it.account ?: (it.type ?: "Phone") }.distinct()
        m["mine"] = mine.any { it.isMain(main) }
        m["starredMine"] = mine.any { it.isMain(main) && it.starred }
        i.given?.let { m["given"] = it }; i.family?.let { m["family"] = it }
        i.company?.let { m["company"] = it }; i.title?.let { m["job"] = it }
        i.relation?.let { m["relation"] = it }; i.nickname?.let { m["nickname"] = it }; i.note?.let { m["note"] = it }
        out.add(m)
      }
    }
    val counts = raws.filter { !it.linkedApp }.groupBy { (it.account ?: "") + "\u0000" + (it.type ?: "") }
    val accounts = counts.map { (k, v) -> mapOf("name" to k.substringBefore('\u0000'), "type" to k.substringAfter('\u0000'), "count" to v.map { it.contact }.distinct().size) }
      .sortedByDescending { it["count"] as Int }
    val gs = groups(cr).filter { !it.hidden && it.title.isNotEmpty() && it.type !in LINKED_APPS }
      .map { mapOf("id" to it.id.toString(), "title" to it.title, "account" to (it.account ?: ""), "type" to (it.type ?: "")) }
    return mapOf("contacts" to out, "groups" to gs, "accounts" to accounts)
  }

  // One contact for the call screen.
  class One(val info: Info, val starred: Boolean, val folders: List<String>)
  // The main account, as picked in FinTrack, for the call screen.
  fun main(ctx: Context): String? = ctx.getSharedPreferences("fintrack_contacts", Context.MODE_PRIVATE).getString("main", null)?.ifBlank { null }
  fun setMain(ctx: Context, v: String) { ctx.getSharedPreferences("fintrack_contacts", Context.MODE_PRIVATE).edit().putString("main", v).apply() }
  fun one(ctx: Context, contactId: Long): One? {
    val cr = ctx.contentResolver
    val raws = raws(cr, contactId)
    if (raws.isEmpty()) return null
    val info = Info()
    fill(ctx, cr, "${Data.CONTACT_ID}=? AND $WANTED_SEL", arrayOf(contactId.toString(), *WANTED), raws.associateBy { it.id }, main(ctx)) { if (it == contactId) info else null }
    val titles = groups(cr).filter { it.id in info.groups && !it.hidden }.map { it.title }.distinct()
    return One(info, raws.any { it.starred && !it.linkedApp }, titles)
  }

  /* ---------------- writing (main account only) ---------------- */

  private fun mainRaws(cr: ContentResolver, contactId: Long, main: String) = raws(cr, contactId).filter { it.isMain(main) }

  private fun apply(cr: ContentResolver, ops: ArrayList<ContentProviderOperation>) =
    if (ops.isEmpty()) emptyArray() else cr.applyBatch(ContactsContract.AUTHORITY, ops)

  // The group with this exact title in the main account, made if missing.
  fun groupId(cr: ContentResolver, title: String, main: String, create: Boolean): Long? {
    val t = title.trim().replace(Regex("\\s*/\\s*"), " / ")
    if (t.isEmpty()) return null
    groups(cr).firstOrNull { it.type == GOOGLE && it.account == main && it.title.equals(t, ignoreCase = true) }?.let { return it.id }
    if (!create) return null
    val v = ContentValues().apply {
      put(Groups.ACCOUNT_TYPE, GOOGLE); put(Groups.ACCOUNT_NAME, main); put(Groups.TITLE, t)
      put(Groups.GROUP_VISIBLE, 1); put(Groups.SHOULD_SYNC, 1)
    }
    return cr.insert(Groups.CONTENT_URI, v)?.let { ContentUris.parseId(it) }
  }
  private fun myContacts(cr: ContentResolver, main: String) = groups(cr).firstOrNull { it.type == GOOGLE && it.account == main && it.system == "Contacts" }?.id

  private fun rowOps(raw: Long?, rawRef: Int?, mime: String): ContentProviderOperation.Builder {
    val b = ContentProviderOperation.newInsert(Data.CONTENT_URI).withValue(Data.MIMETYPE, mime)
    return if (raw != null) b.withValue(Data.RAW_CONTACT_ID, raw) else b.withValueBackReference(Data.RAW_CONTACT_ID, rawRef!!)
  }

  /**
   * Saves a contact into the main account. Without a copy there yet, one is made and linked to the
   * existing contact, so copies in other accounts stay exactly as they are. Returns the contact id.
   */
  fun save(ctx: Context, json: String, main: String): String {
    require(main.isNotBlank()) { "Pick your main Google account first" }
    val cr = ctx.contentResolver
    val j = JSONObject(json)
    val contactId = j.optString("id").toLongOrNull()
    val s = { k: String -> j.optString(k).trim().takeIf { it.isNotEmpty() && it != "null" } }
    // Groups first: new ones need their ids.
    val groupIds = LinkedHashSet<Long>()
    myContacts(cr, main)?.let { groupIds.add(it) }
    j.optJSONArray("groups")?.let { a -> for (k in 0 until a.length()) groupId(cr, a.optString(k), main, true)?.let { groupIds.add(it) } }

    val ops = ArrayList<ContentProviderOperation>()
    val existing = contactId?.let { mainRaws(cr, it, main).firstOrNull() }
    val raw: Long? = existing?.id
    var ref: Int? = null
    if (raw == null) {
      ref = ops.size
      ops.add(ContentProviderOperation.newInsert(RawContacts.CONTENT_URI)
        .withValue(RawContacts.ACCOUNT_TYPE, GOOGLE).withValue(RawContacts.ACCOUNT_NAME, main)
        .withValue(RawContacts.STARRED, if (j.optBoolean("starred")) 1 else 0).build())
      // Link the new copy to the contact as it is now (the other account's copy is not changed).
      contactId?.let { cid -> raws(cr, cid).firstOrNull { !it.linkedApp }?.let { other ->
        ops.add(ContentProviderOperation.newUpdate(ContactsContract.AggregationExceptions.CONTENT_URI)
          .withValue(ContactsContract.AggregationExceptions.TYPE, ContactsContract.AggregationExceptions.TYPE_KEEP_TOGETHER)
          .withValue(ContactsContract.AggregationExceptions.RAW_CONTACT_ID1, other.id)
          .withValueBackReference(ContactsContract.AggregationExceptions.RAW_CONTACT_ID2, ref).build())
      } }
    } else {
      ops.add(ContentProviderOperation.newDelete(Data.CONTENT_URI)
        .withSelection("${Data.RAW_CONTACT_ID}=? AND ${Data.MIMETYPE} IN (${MANAGED.joinToString(",") { "?" }})", arrayOf(raw.toString(), *MANAGED)).build())
      // Only the custom relation is FinTrack's; typed ones (spouse, child…) are left alone.
      ops.add(ContentProviderOperation.newDelete(Data.CONTENT_URI)
        .withSelection("${Data.RAW_CONTACT_ID}=? AND ${Data.MIMETYPE}=? AND (${Data.DATA2}=0 OR ${Data.DATA2} IS NULL)", arrayOf(raw.toString(), Relation.CONTENT_ITEM_TYPE)).build())
      ops.add(ContentProviderOperation.newUpdate(ContentUris.withAppendedId(RawContacts.CONTENT_URI, raw))
        .withValue(RawContacts.STARRED, if (j.optBoolean("starred")) 1 else 0).build())
    }
    val name = s("name") ?: throw IllegalArgumentException("A name is needed")
    ops.add(rowOps(raw, ref, StructuredName.CONTENT_ITEM_TYPE).withValue(StructuredName.DISPLAY_NAME, name)
      .withValue(StructuredName.GIVEN_NAME, s("given")).withValue(StructuredName.FAMILY_NAME, s("family")).build())
    val phones = j.optJSONArray("phones") ?: JSONArray()
    val seen = HashSet<String>()
    for (k in 0 until phones.length()) {
      val p = phones.optJSONObject(k) ?: continue
      val n = p.optString("number").trim()
      val d = n.filter { it.isDigit() }.takeLast(10)
      if (d.length < 3 || !seen.add(d)) continue
      val type = p.optInt("type", Phone.TYPE_MOBILE)
      val b = rowOps(raw, ref, Phone.CONTENT_ITEM_TYPE).withValue(Phone.NUMBER, n).withValue(Phone.TYPE, type)
      if (type == Phone.TYPE_CUSTOM) b.withValue(Phone.LABEL, p.optString("custom"))
      ops.add(b.build())
    }
    if (s("company") != null || s("job") != null)
      ops.add(rowOps(raw, ref, Organization.CONTENT_ITEM_TYPE).withValue(Organization.COMPANY, s("company")).withValue(Organization.TITLE, s("job")).withValue(Organization.TYPE, Organization.TYPE_WORK).build())
    s("relation")?.let { ops.add(rowOps(raw, ref, Relation.CONTENT_ITEM_TYPE).withValue(Relation.TYPE, Relation.TYPE_CUSTOM).withValue(Relation.NAME, it).withValue(Relation.LABEL, it).build()) }
    s("nickname")?.let { ops.add(rowOps(raw, ref, Nickname.CONTENT_ITEM_TYPE).withValue(Nickname.NAME, it).withValue(Nickname.TYPE, Nickname.TYPE_DEFAULT).build()) }
    s("note")?.let { ops.add(rowOps(raw, ref, Note.CONTENT_ITEM_TYPE).withValue(Note.NOTE, it).build()) }
    groupIds.forEach { g -> ops.add(rowOps(raw, ref, GroupMembership.CONTENT_ITEM_TYPE).withValue(GroupMembership.GROUP_ROW_ID, g).build()) }
    val res = apply(cr, ops)
    val rawId = raw ?: res.getOrNull(ref!!)?.uri?.let { ContentUris.parseId(it) } ?: return contactId?.toString() ?: ""
    cr.query(ContentUris.withAppendedId(RawContacts.CONTENT_URI, rawId), arrayOf(RawContacts.CONTACT_ID), null, null, null)?.use { c -> if (c.moveToFirst()) return c.getLong(0).toString() }
    return contactId?.toString() ?: ""
  }

  // Deletes the main account's copy of each contact. Copies in other accounts stay.
  // Returns how many contacts were deleted and how many had no copy in the main account.
  fun delete(ctx: Context, ids: List<String>, main: String): Map<String, Int> {
    val cr = ctx.contentResolver
    var done = 0; var skipped = 0
    val ops = ArrayList<ContentProviderOperation>()
    ids.mapNotNull { it.toLongOrNull() }.forEach { id ->
      val mine = mainRaws(cr, id, main)
      if (mine.isEmpty()) skipped++ else done++
      mine.forEach { ops.add(ContentProviderOperation.newDelete(ContentUris.withAppendedId(RawContacts.CONTENT_URI, it.id)).build()) }
    }
    ops.chunked(200).forEach { apply(cr, ArrayList(it)) }
    return mapOf("done" to done, "skipped" to skipped)
  }

  fun rename(ctx: Context, ids: List<String>, names: List<String>, given: List<String>, family: List<String>, main: String): Map<String, Int> {
    val cr = ctx.contentResolver
    var done = 0; var skipped = 0
    val ops = ArrayList<ContentProviderOperation>()
    ids.forEachIndexed { k, idS ->
      val id = idS.toLongOrNull() ?: return@forEachIndexed
      val name = names.getOrNull(k)?.trim().orEmpty()
      if (name.isEmpty()) return@forEachIndexed
      val mine = mainRaws(cr, id, main)
      if (mine.isEmpty()) { skipped++; return@forEachIndexed }
      done++
      mine.forEach { r ->
        ops.add(ContentProviderOperation.newDelete(Data.CONTENT_URI).withSelection("${Data.RAW_CONTACT_ID}=? AND ${Data.MIMETYPE}=?", arrayOf(r.id.toString(), StructuredName.CONTENT_ITEM_TYPE)).build())
        ops.add(ContentProviderOperation.newInsert(Data.CONTENT_URI).withValue(Data.RAW_CONTACT_ID, r.id).withValue(Data.MIMETYPE, StructuredName.CONTENT_ITEM_TYPE)
          .withValue(StructuredName.DISPLAY_NAME, name)
          .withValue(StructuredName.GIVEN_NAME, given.getOrNull(k)?.trim()?.ifEmpty { null })
          .withValue(StructuredName.FAMILY_NAME, family.getOrNull(k)?.trim()?.ifEmpty { null }).build())
      }
    }
    ops.chunked(200).forEach { apply(cr, ArrayList(it)) }
    return mapOf("done" to done, "skipped" to skipped)
  }

  // Star only the main account's copy (starring the whole contact would also star other accounts' copies).
  fun star(ctx: Context, id: String, on: Boolean, main: String): Int {
    val cr = ctx.contentResolver
    val mine = mainRaws(cr, id.toLongOrNull() ?: return 0, main)
    mine.forEach { cr.update(ContentUris.withAppendedId(RawContacts.CONTENT_URI, it.id), ContentValues().apply { put(RawContacts.STARRED, if (on) 1 else 0) }, null, null) }
    return mine.size
  }

  // Adds a line at the end of the main account's note, so the first line (the place, the batch…) stays.
  fun appendNote(ctx: Context, id: String, text: String, main: String): Boolean {
    val cr = ctx.contentResolver
    val r = mainRaws(cr, id.toLongOrNull() ?: return false, main).firstOrNull() ?: return false
    var rowId: Long? = null; var old = ""
    cr.query(Data.CONTENT_URI, arrayOf(Data._ID, Note.NOTE), "${Data.RAW_CONTACT_ID}=? AND ${Data.MIMETYPE}=?", arrayOf(r.id.toString(), Note.CONTENT_ITEM_TYPE), null)?.use { c ->
      if (c.moveToFirst()) { rowId = c.getLong(0); old = c.getString(1) ?: "" }
    }
    val v = listOf(old.trimEnd(), text.trim()).filter { it.isNotEmpty() }.joinToString("\n")
    val rid = rowId
    if (rid != null) cr.update(ContentUris.withAppendedId(Data.CONTENT_URI, rid), ContentValues().apply { put(Note.NOTE, v) }, null, null)
    else cr.insert(Data.CONTENT_URI, ContentValues().apply { put(Data.RAW_CONTACT_ID, r.id); put(Data.MIMETYPE, Note.CONTENT_ITEM_TYPE); put(Note.NOTE, v) })
    return true
  }

  // A note typed on the call-ended screen goes straight into the contact's note in the main account
  // ("30 Dec: talked about rent"). Returns false when there is no copy there; FinTrack then keeps it.
  fun noteAfterCall(ctx: Context, number: String, text: String): Boolean {
    val main = main(ctx) ?: return false
    if (ctx.checkSelfPermission(android.Manifest.permission.WRITE_CONTACTS) != android.content.pm.PackageManager.PERMISSION_GRANTED) return false
    return runCatching {
      var id: Long = -1
      ctx.contentResolver.query(android.net.Uri.withAppendedPath(ContactsContract.PhoneLookup.CONTENT_FILTER_URI, android.net.Uri.encode(number)), arrayOf(ContactsContract.PhoneLookup._ID), null, null, null)?.use { c -> if (c.moveToFirst()) id = c.getLong(0) }
      val day = java.text.SimpleDateFormat("d MMM", java.util.Locale.ENGLISH).format(java.util.Date())
      id >= 0 && appendNote(ctx, id.toString(), "$day: $text", main)
    }.getOrDefault(false)
  }

  // Puts contacts in a label of the main account, or takes them out. Contacts with no copy there are skipped.
  fun setGroup(ctx: Context, ids: List<String>, title: String, on: Boolean, main: String): Map<String, Int> {
    val cr = ctx.contentResolver
    val g = groupId(cr, title, main, on) ?: return mapOf("done" to 0, "skipped" to ids.size)
    var done = 0; var skipped = 0
    val ops = ArrayList<ContentProviderOperation>()
    ids.mapNotNull { it.toLongOrNull() }.forEach { id ->
      val mine = mainRaws(cr, id, main)
      if (mine.isEmpty()) { skipped++; return@forEach }
      done++
      mine.forEach { r ->
        ops.add(ContentProviderOperation.newDelete(Data.CONTENT_URI).withSelection("${Data.RAW_CONTACT_ID}=? AND ${Data.MIMETYPE}=? AND ${GroupMembership.GROUP_ROW_ID}=?", arrayOf(r.id.toString(), GroupMembership.CONTENT_ITEM_TYPE, g.toString())).build())
        if (on) ops.add(ContentProviderOperation.newInsert(Data.CONTENT_URI).withValue(Data.RAW_CONTACT_ID, r.id).withValue(Data.MIMETYPE, GroupMembership.CONTENT_ITEM_TYPE).withValue(GroupMembership.GROUP_ROW_ID, g).build())
      }
    }
    ops.chunked(200).forEach { apply(cr, ArrayList(it)) }
    return mapOf("done" to done, "skipped" to skipped)
  }

  // Renames a label and every label inside it ("Work" → "Office" also turns "Work / Neemo" into "Office / Neemo").
  fun renameFolder(ctx: Context, from: String, to: String, main: String): Int {
    val cr = ctx.contentResolver
    val a = from.trim(); val b = to.trim().replace(Regex("\\s*/\\s*"), " / ")
    if (a.isEmpty() || b.isEmpty()) return 0
    var n = 0
    groups(cr).filter { it.type == GOOGLE && it.account == main && it.system == null && (it.title == a || it.title.startsWith("$a / ")) }.forEach { g ->
      n += cr.update(ContentUris.withAppendedId(Groups.CONTENT_URI, g.id), ContentValues().apply { put(Groups.TITLE, b + g.title.substring(a.length)) }, null, null)
    }
    return n
  }

  // Deletes a label and the labels inside it. The people stay in your contacts.
  fun deleteFolder(ctx: Context, title: String, main: String): Int {
    val cr = ctx.contentResolver
    val a = title.trim()
    var n = 0
    groups(cr).filter { it.type == GOOGLE && it.account == main && it.system == null && (it.title == a || it.title.startsWith("$a / ")) }.forEach { g ->
      n += cr.delete(ContentUris.withAppendedId(Groups.CONTENT_URI, g.id), null, null)
    }
    return n
  }
}
