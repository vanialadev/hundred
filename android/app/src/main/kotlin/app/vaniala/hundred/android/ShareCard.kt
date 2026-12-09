package app.vaniala.hundred.android

import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Shader
import android.graphics.Typeface
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import androidx.core.content.FileProvider
import java.io.File

/** O que vai escrito no cartão. */
data class Card(val headline: String, val title: String, val points: Int, val streak: Int, val level: String)

/** Cartão de imagem para compartilhar, desenhado no próprio aparelho. Quadrado (1080x1080) ou stories (1080x1920). */
object ShareCard {
    const val SIZE = 1080

    fun render(card: Card, height: Int): Bitmap {
        val bitmap = Bitmap.createBitmap(SIZE, height, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        canvas.drawRect(0f, 0f, SIZE.toFloat(), height.toFloat(), Paint().apply {
            shader = LinearGradient(0f, 0f, SIZE.toFloat(), height.toFloat(), 0xFFFF9A66.toInt(), 0xFFC2410C.toInt(), Shader.TileMode.CLAMP)
        })
        val centerY = height / 2f
        val white = 0xFFFFFFFF.toInt()
        text(canvas, card.headline.uppercase(), 56f, white, 90f, centerY - 360f, bold = true, alpha = 210)
        val titleBottom = text(canvas, card.title, if (card.title.length > 70) 64f else 78f, white, 90f, centerY - 270f, bold = true, maxLines = 6)
        val stats = "🔥 ${card.streak} ${if (card.streak == 1) "dia" else "dias"}   ⭐ ${card.points} pontos"
        text(canvas, stats, 56f, white, 90f, titleBottom + 70f, bold = true)
        text(canvas, "🏅 ${card.level}", 48f, white, 90f, titleBottom + 150f, alpha = 230)
        // Marca d'água: é o que apresenta o app para quem vê.
        text(canvas, "Hundred", 64f, white, 90f, height - 190f, bold = true)
        text(canvas, "Uma coisa nova por dia · vanialadev.github.io/hundred", 36f, white, 90f, height - 110f, alpha = 200)
        return bitmap
    }

    /** Escreve texto com quebra de linha e devolve onde ele termina. */
    private fun text(canvas: Canvas, value: String, size: Float, color: Int, x: Float, y: Float, bold: Boolean = false, alpha: Int = 255, maxLines: Int = 3): Float {
        val paint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
            this.color = color
            this.alpha = alpha
            textSize = size
            typeface = if (bold) Typeface.DEFAULT_BOLD else Typeface.DEFAULT
        }
        val layout = StaticLayout.Builder.obtain(value, 0, value.length, paint, SIZE - 180)
            .setAlignment(Layout.Alignment.ALIGN_NORMAL).setMaxLines(maxLines).setEllipsize(android.text.TextUtils.TruncateAt.END).build()
        canvas.save()
        canvas.translate(x, y)
        layout.draw(canvas)
        canvas.restore()
        return y + layout.height
    }

    /** Abre o menu de compartilhar do celular com a imagem. */
    fun share(context: Context, card: Card, story: Boolean) {
        val folder = File(context.cacheDir, "cartoes").apply { mkdirs() }
        val file = File(folder, if (story) "hundred-stories.png" else "hundred.png")
        file.outputStream().use { render(card, if (story) 1920 else SIZE).compress(Bitmap.CompressFormat.PNG, 100, it) }
        val uri = FileProvider.getUriForFile(context, "${context.packageName}.cartoes", file)
        val send = Intent(Intent.ACTION_SEND).apply {
            type = "image/png"
            putExtra(Intent.EXTRA_STREAM, uri)
            putExtra(Intent.EXTRA_TEXT, "Hundred: uma coisa nova por dia. https://vanialadev.github.io/hundred/")
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        context.startActivity(Intent.createChooser(send, "Compartilhar").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION))
    }
}
