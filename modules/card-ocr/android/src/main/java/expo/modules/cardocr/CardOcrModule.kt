package expo.modules.cardocr

import android.net.Uri
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// Reads the text on a photo of a card, on the phone. Nothing is sent anywhere.
class CardOcrModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("CardOcr")

    AsyncFunction("recognize") { uri: String, promise: Promise ->
      val context = appContext.reactContext
      if (context == null) {
        promise.reject("E_CONTEXT", "No Android context", null)
        return@AsyncFunction
      }
      try {
        val image = InputImage.fromFilePath(context, Uri.parse(uri))
        val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
        recognizer.process(image)
          .addOnSuccessListener { result ->
            promise.resolve(result.text)
            recognizer.close()
          }
          .addOnFailureListener { e ->
            promise.reject("E_OCR", e.message ?: "Could not read the card", e)
            recognizer.close()
          }
      } catch (e: Exception) {
        promise.reject("E_OCR", e.message ?: "Could not read the card", e)
      }
    }
  }
}
