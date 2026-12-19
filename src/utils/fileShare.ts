import { Capacitor, registerPlugin } from '@capacitor/core'
import { downloadName, saveBlobAsFile } from '@/utils/fileDownload'

interface FileSaverWhatsApp {
  shareToWhatsApp(options: { filename: string; data: string; mimeType: string; phone: string; text: string }): Promise<void>
}
/** Plugin lokal Android yang sama dengan unduhan: FileSaverPlugin.kt. */
const FileSaver = registerPlugin<FileSaverWhatsApp>('FileSaver')

/** Nomor Indonesia apa pun (0812…, +62 812…, 812…) menjadi 62812…; kosong bila tidak masuk akal. */
export function whatsappNumber(raw: string | null | undefined): string {
  let digits = String(raw ?? '').replace(/\D/g, '')
  if (digits.startsWith('00')) digits = digits.slice(2)
  if (digits.startsWith('0')) digits = `62${digits.slice(1)}`
  else if (digits.startsWith('8')) digits = `62${digits}`
  return /^\d{10,15}$/.test(digits) ? digits : ''
}

/**
 * Android: membuka chat WhatsApp klien dengan berkas terlampir.
 * Mengembalikan false bila tidak bisa (bukan Android, nomor tidak valid, WhatsApp belum terpasang),
 * dan pemanggil memakai lembar bagikan biasa.
 */
export async function shareToWhatsApp(blob: Blob, filename: string, phone: string, text: string): Promise<boolean> {
  const number = whatsappNumber(phone)
  if (!number || Capacitor.getPlatform() !== 'android') return false
  try {
    await FileSaver.shareToWhatsApp({ filename: downloadName(filename, blob.type), data: await toBase64(blob), mimeType: blob.type || 'application/pdf', phone: number, text })
    return true
  } catch (error) {
    console.warn('Chat WhatsApp gagal dibuka:', error)
    return false
  }
}

export type FileShareResult = 'shared' | 'cancelled' | 'saved'

const isCancel = (error: unknown) => /cancel|abort/i.test(String((error as any)?.name ?? '') + String((error as any)?.message ?? ''))

function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '')
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

/**
 * Membuka lembar bagikan dengan berkas terlampir, jadi admin bisa memilih WhatsApp
 * lalu kontak klien. Tanpa lembar bagikan, berkas diunduh saja.
 */
export async function shareFile(blob: Blob, filename: string, message: { title: string; text: string }): Promise<FileShareResult> {
  const name = downloadName(filename, blob.type)
  try {
    if (Capacitor.isNativePlatform()) {
      const [{ Filesystem, Directory }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')])
      const { uri } = await Filesystem.writeFile({ path: name, data: await toBase64(blob), directory: Directory.Cache })
      await Share.share({ title: message.title, text: message.text, files: [uri], dialogTitle: message.title })
      return 'shared'
    }
    const file = new File([blob], name, { type: blob.type })
    if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: message.title, text: message.text })
      return 'shared'
    }
  } catch (error) {
    if (isCancel(error)) return 'cancelled'
    console.warn('Lembar bagikan gagal dibuka:', error)
  }
  await saveBlobAsFile(blob, name)
  return 'saved'
}
