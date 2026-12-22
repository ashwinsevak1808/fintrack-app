package expo.modules.finreader

import android.Manifest
import android.content.pm.PackageManager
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
  override fun definition() = ModuleDefinition {
    Name("FinReader")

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
