package com.poliland.kairagi

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.ContentValues
import android.content.Intent
import android.content.pm.PackageManager
import androidx.core.content.FileProvider
import android.media.MediaScannerConnection
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import androidx.annotation.RequiresApi
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.getcapacitor.PermissionState
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import java.io.File

/**
 * Menyimpan file langsung ke folder Download publik, tanpa lembar Bagikan.
 * Android 10+ lewat MediaStore (tanpa izin). Android 7-9 menulis langsung dan butuh izin penyimpanan.
 */
@CapacitorPlugin(
    name = "FileSaver",
    permissions = [
        Permission(strings = [Manifest.permission.WRITE_EXTERNAL_STORAGE], alias = "storage"),
    ],
)
class FileSaverPlugin : Plugin() {

    @PluginMethod
    fun saveToDownloads(call: PluginCall) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q && getPermissionState("storage") != PermissionState.GRANTED) {
            requestPermissionForAlias("storage", call, "onStoragePermission")
            return
        }
        write(call)
    }

    /**
     * Membuka chat WhatsApp dengan nomor tertentu dan melampirkan berkas, tinggal menekan kirim.
     * Memakai extra "jid" milik WhatsApp; WhatsApp Bisnis dicoba bila WhatsApp biasa tidak terpasang.
     * phone berisi digit lengkap dengan kode negara, tanpa tanda plus.
     */
    @PluginMethod
    fun shareToWhatsApp(call: PluginCall) {
        val name = call.getString("filename")?.let { File(it).name }?.trim()
        val data = call.getString("data")
        val phone = call.getString("phone")?.filter { it.isDigit() }
        if (name.isNullOrEmpty() || data == null || phone.isNullOrEmpty()) {
            call.reject("filename, data, dan phone wajib diisi.", "invalid_args")
            return
        }
        val mimeType = call.getString("mimeType")?.takeIf { it.isNotBlank() } ?: "application/pdf"
        try {
            val folder = File(context.cacheDir, "shared").apply { mkdirs() }
            val file = File(folder, name)
            file.writeBytes(Base64.decode(data, Base64.DEFAULT))
            val uri = FileProvider.getUriForFile(context, context.packageName + ".fileprovider", file)
            val pkg = listOf("com.whatsapp", "com.whatsapp.w4b").firstOrNull { installed(it) }
            if (pkg == null) {
                call.reject("WhatsApp belum terpasang.", "whatsapp_missing")
                return
            }
            val intent = Intent(Intent.ACTION_SEND).apply {
                type = mimeType
                setPackage(pkg)
                putExtra(Intent.EXTRA_STREAM, uri)
                call.getString("text")?.let { putExtra(Intent.EXTRA_TEXT, it) }
                putExtra("jid", "$phone@s.whatsapp.net")
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
            call.resolve()
        } catch (e: Exception) {
            call.reject("WhatsApp tidak dapat dibuka.", "share_failed", e)
        }
    }

    private fun installed(pkg: String): Boolean = try {
        context.packageManager.getPackageInfo(pkg, 0)
        true
    } catch (e: PackageManager.NameNotFoundException) {
        false
    }

    @PermissionCallback
    fun onStoragePermission(call: PluginCall) {
        if (getPermissionState("storage") != PermissionState.GRANTED) {
            call.reject("Izin penyimpanan ditolak.", "permission_denied")
            return
        }
        write(call)
    }

    private fun write(call: PluginCall) {
        val name = call.getString("filename")?.let { File(it).name }?.trim()
        val data = call.getString("data")
        if (name.isNullOrEmpty() || data == null) {
            call.reject("filename dan data wajib diisi.", "invalid_args")
            return
        }
        val mimeType = call.getString("mimeType")?.takeIf { it.isNotBlank() } ?: "application/octet-stream"
        val notifId = (System.currentTimeMillis() % Int.MAX_VALUE).toInt()
        try {
            val bytes = Base64.decode(data, Base64.DEFAULT)
            showProgress(notifId, name, 0)
            val uri = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                writeWithMediaStore(name, mimeType, bytes) { showProgress(notifId, name, it) }
            } else {
                writeToPublicFolder(name, mimeType, bytes) { showProgress(notifId, name, it) }
            }
            showDone(notifId, name, mimeType, uri)
            call.resolve()
        } catch (e: Exception) {
            NotificationManagerCompat.from(context).cancel(notifId)
            call.reject("File tidak dapat disimpan.", "write_failed", e)
        }
    }

    /** Menulis per potongan agar progres unduhan bisa tampil di notifikasi. */
    private fun copyWithProgress(bytes: ByteArray, sink: java.io.OutputStream, onProgress: (Int) -> Unit) {
        val chunk = 64 * 1024
        var offset = 0
        var lastPercent = -1
        while (offset < bytes.size) {
            val length = minOf(chunk, bytes.size - offset)
            sink.write(bytes, offset, length)
            offset += length
            val percent = offset * 100 / bytes.size
            if (percent != lastPercent) {
                lastPercent = percent
                onProgress(percent)
            }
        }
    }

    /** MediaStore menomori sendiri bila nama file sudah ada. */
    @RequiresApi(Build.VERSION_CODES.Q)
    private fun writeWithMediaStore(name: String, mimeType: String, bytes: ByteArray, onProgress: (Int) -> Unit): Uri {
        val resolver = context.contentResolver
        val values = ContentValues().apply {
            put(MediaStore.Downloads.DISPLAY_NAME, name)
            put(MediaStore.Downloads.MIME_TYPE, mimeType)
            put(MediaStore.Downloads.IS_PENDING, 1)
        }
        val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
            ?: error("MediaStore menolak file baru")
        try {
            resolver.openOutputStream(uri).use { stream -> copyWithProgress(bytes, requireNotNull(stream), onProgress) }
            resolver.update(uri, ContentValues().apply { put(MediaStore.Downloads.IS_PENDING, 0) }, null, null)
        } catch (e: Exception) {
            resolver.delete(uri, null, null)
            throw e
        }
        return uri
    }

    private fun writeToPublicFolder(name: String, mimeType: String, bytes: ByteArray, onProgress: (Int) -> Unit): Uri {
        @Suppress("DEPRECATION")
        val folder = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
        folder.mkdirs()
        val base = name.substringBeforeLast('.')
        val extension = name.substringAfterLast('.', "").let { if (it.isEmpty()) "" else ".$it" }
        var target = File(folder, name)
        var number = 1
        while (target.exists()) {
            target = File(folder, "$base (${number++})$extension")
        }
        target.outputStream().use { copyWithProgress(bytes, it, onProgress) }
        // Tanpa pemindaian, file belum muncul di aplikasi Unduhan.
        MediaScannerConnection.scanFile(context, arrayOf(target.absolutePath), arrayOf(mimeType), null)
        return FileProvider.getUriForFile(context, context.packageName + ".fileprovider", target)
    }

    // ------------------------------------------------------- notifikasi unduhan

    private fun downloadChannel(id: String, label: String, importance: Int) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val manager = context.getSystemService(NotificationManager::class.java)
        if (manager.getNotificationChannel(id) != null) return
        manager.createNotificationChannel(NotificationChannel(id, label, importance).apply { setShowBadge(false) })
    }

    private var lastShownPercent = -1

    /** Progres di bilah notifikasi. Nilai 100 ditampilkan lewat [showDone]. */
    private fun showProgress(id: Int, name: String, percent: Int) {
        if (!NotificationHelper.canPost(context)) return
        if (percent != 0 && percent < 100 && percent - lastShownPercent < 10) return
        lastShownPercent = percent
        downloadChannel(PROGRESS_CHANNEL, "Proses unduhan", NotificationManager.IMPORTANCE_LOW)
        val builder = NotificationCompat.Builder(context, PROGRESS_CHANNEL)
            .setSmallIcon(android.R.drawable.stat_sys_download)
            .setContentTitle("Mengunduh")
            .setContentText(name)
            .setProgress(100, percent, false)
            .setOnlyAlertOnce(true)
            .setOngoing(true)
            .setSilent(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
        NotificationManagerCompat.from(context).notify(id, builder.build())
    }

    /** Notifikasi selesai di bagian atas layar; menekannya membuka berkas. */
    private fun showDone(id: Int, name: String, mimeType: String, uri: Uri) {
        lastShownPercent = -1
        if (!NotificationHelper.canPost(context)) return
        downloadChannel(DONE_CHANNEL, "Unduhan selesai", NotificationManager.IMPORTANCE_HIGH)
        val open = Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(uri, mimeType)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        val pending = PendingIntent.getActivity(
            context, id, open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        val builder = NotificationCompat.Builder(context, DONE_CHANNEL)
            .setSmallIcon(android.R.drawable.stat_sys_download_done)
            .setColor(ContextCompat.getColor(context, R.color.notif_status_color))
            .setContentTitle("Unduhan selesai")
            .setContentText("$name. Ketuk untuk membuka.")
            .setStyle(NotificationCompat.BigTextStyle().bigText("$name. Ketuk untuk membuka."))
            .setContentIntent(pending)
            .addAction(0, "Lihat", pending)
            .setAutoCancel(true)
            .setCategory(NotificationCompat.CATEGORY_STATUS)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
        NotificationManagerCompat.from(context).notify(id, builder.build())
    }

    private companion object {
        const val PROGRESS_CHANNEL = "poliland_download_progress"
        const val DONE_CHANNEL = "poliland_download_done"
    }
}
