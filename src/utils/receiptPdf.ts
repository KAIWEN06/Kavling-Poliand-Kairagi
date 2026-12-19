import type { jsPDF } from 'jspdf'
import capUrl from '@/assets/CAP/cap.png'
import logoUrl from '@/assets/logos/logo.png'
import { drawLetterhead, loadLetterhead, LOGO_RATIO } from '@/utils/letterhead'
import { terbilangRupiah } from '@/utils/terbilang'
import { receiptRupiah, type ReceiptData } from '@/services/Finance/receiptService'

const PROJECT = 'PoliLand Kairagi'
const AREA = 'Kel. Kairagi Dua, Kec. Mapanget, Kota Manado'
/** Nama di bawah cap. Ganti dengan nama PT bila sudah resmi. */
const SELLER = 'PoliLand Kairagi'

const GREEN: [number, number, number] = [30, 77, 43]
const GREEN_SOFT: [number, number, number] = [236, 244, 238]
const INK: [number, number, number] = [26, 26, 26]
const MUTED: [number, number, number] = [92, 92, 92]
const RULE: [number, number, number] = [214, 220, 215]

const MARGIN = 48

/** Cap asli 2 MB. Diperkecil dulu supaya PDF tetap ringan dan cepat dibagikan. */
async function loadCap(): Promise<Uint8Array | null> {
  try {
    const image = new Image()
    image.src = capUrl
    await image.decode()
    const side = 360
    const canvas = document.createElement('canvas')
    canvas.width = side
    canvas.height = Math.round(side * (image.naturalHeight / image.naturalWidth))
    canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
    return blob ? new Uint8Array(await blob.arrayBuffer()) : null
  } catch {
    return null
  }
}

async function loadLogo(): Promise<Uint8Array | null> {
  return fetch(logoUrl).then(async (res) => (res.ok ? new Uint8Array(await res.arrayBuffer()) : null)).catch(() => null)
}

export function formatReceiptDate(dateIso: string): string {
  if (!dateIso) return '-'
  return new Date(`${dateIso}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
}

/** Teks pesan WhatsApp yang menyertai kuitansi. */
export function receiptShareText(data: ReceiptData): string {
  return `Kuitansi pembayaran ${data.number}\n${data.buyerName}, ${receiptRupiah(data.amount + data.penalty)}\nKaveling ${data.block} / ${data.lot}, ${formatReceiptDate(data.dateIso)}`
}

export const receiptFileName = (data: ReceiptData) => `Kuitansi-${data.number.replace(/\//g, '-')}.pdf`

export async function buildReceiptPdf(data: ReceiptData): Promise<Blob> {
  const [{ jsPDF }, letterhead, logo, cap] = await Promise.all([import('jspdf'), loadLetterhead(), loadLogo(), loadCap()])
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const pageW = doc.internal.pageSize.getWidth()
  const pageH = doc.internal.pageSize.getHeight()
  const right = pageW - MARGIN
  const width = right - MARGIN

  // Watermark: logo besar, sangat tipis, di bawah semua teks.
  if (logo) {
    const w = 360
    const h = w * LOGO_RATIO
    doc.saveGraphicsState()
    doc.setGState(new (doc as any).GState({ opacity: 0.07 }))
    doc.addImage(logo, 'PNG', (pageW - w) / 2, 330, w, h, 'logo', 'FAST')
    doc.restoreGraphicsState()
  }

  drawLetterhead(doc, letterhead, MARGIN)

  const text = (value: string, x: number, y: number, size: number, style: 'normal' | 'bold' | 'italic' = 'normal', color = INK, align: 'left' | 'center' | 'right' = 'left') => {
    doc.setFont('helvetica', style)
    doc.setFontSize(size)
    doc.setTextColor(...color)
    doc.text(value, x, y, { align })
  }
  const wrap = (value: string, maxWidth: number, size: number, style: 'normal' | 'bold' = 'normal') => {
    doc.setFont('helvetica', style)
    doc.setFontSize(size)
    return doc.splitTextToSize(value, maxWidth) as string[]
  }

  // Judul
  let y = 166
  text('KWITANSI PEMBAYARAN', pageW / 2, y, 17, 'bold', GREEN, 'center')
  y += 17
  text('Pembelian Tanah Kaveling', pageW / 2, y, 11, 'normal', MUTED, 'center')
  y += 22
  text(`No. Kwitansi: ${data.number}`, pageW / 2, y, 11, 'bold', INK, 'center')
  y += 12
  text('Pembayaran ini sudah terkonfirmasi oleh admin', pageW / 2, y + 2, 9, 'normal', GREEN, 'center')
  y += 26

  // Baris label / isi dengan garis tipis di bawahnya.
  const LABEL_W = 118
  const row = (label: string, value: string, bold = false) => {
    const lines = wrap(value || '-', width - LABEL_W, 10.5, bold ? 'bold' : 'normal')
    text(label, MARGIN, y, 10, 'normal', MUTED)
    doc.setFont('helvetica', bold ? 'bold' : 'normal')
    doc.setFontSize(10.5)
    doc.setTextColor(...INK)
    doc.text(lines, MARGIN + LABEL_W, y)
    y += lines.length * 13 + 5
    doc.setDrawColor(...RULE)
    doc.setLineWidth(0.5)
    doc.line(MARGIN, y - 9, right, y - 9)
  }
  const heading = (value: string) => {
    text(value.toUpperCase(), MARGIN, y, 9, 'bold', GREEN)
    y += 15
  }

  heading('Telah terima dari')
  row('Nama', data.buyerName, true)
  row('NIK', data.buyerNik)
  row('Alamat', data.buyerAddress)
  y += 6

  // Kotak jumlah: bagian yang paling dicari pembaca.
  const total = data.amount + data.penalty
  const words = wrap(terbilangRupiah(total), width - 32, 10.5, 'bold')
  const boxH = 54 + words.length * 14 + (data.penalty ? 14 : 0)
  doc.setFillColor(...GREEN_SOFT)
  doc.setDrawColor(...GREEN)
  doc.setLineWidth(0.8)
  doc.roundedRect(MARGIN, y, width, boxH, 8, 8, 'FD')
  text('UANG SEJUMLAH', MARGIN + 16, y + 20, 9, 'bold', GREEN)
  text(receiptRupiah(total), right - 16, y + 24, 22, 'bold', GREEN, 'right')
  doc.setFont('helvetica', 'italic')
  doc.setFontSize(10.5)
  doc.setTextColor(...INK)
  doc.text(words.map((line, i) => (i === 0 ? `# ${line}` : line)).map((line, i, all) => (i === all.length - 1 ? `${line} #` : line)), MARGIN + 16, y + 46)
  if (data.penalty) {
    text(`Termasuk denda keterlambatan ${receiptRupiah(data.penalty)}`, MARGIN + 16, y + 46 + words.length * 14, 9, 'normal', MUTED)
  }
  y += boxH + 22

  heading('Untuk pembayaran')
  row('Keperluan', data.purpose, true)
  row('Lokasi', `Kaveling ${PROJECT}, ${AREA}`)
  row('Blok / No. Kaveling', `${/^blok\b/i.test(data.block) ? data.block : `Blok ${data.block}`} / No. ${data.lot}`)
  row('Luas tanah', data.area)
  if (data.spkNumber) row('Dasar transaksi', `SPK No. ${data.spkNumber}`)
  row('Metode bayar', data.method)
  row('Tanggal bayar', formatReceiptDate(data.dateIso))
  y += 8

  // Saldo: tiga angka sejajar, mudah dibandingkan.
  if (data.lotPrice) {
    const cells: Array<[string, string, boolean]> = [
      ['Harga kaveling', receiptRupiah(data.lotPrice), false],
      ['Total masuk', receiptRupiah(data.totalPaid ?? 0), false],
      ['Sisa pembayaran', receiptRupiah(data.balance ?? 0), true],
    ]
    const cellW = width / 3
    doc.setDrawColor(...RULE)
    doc.setLineWidth(0.7)
    doc.roundedRect(MARGIN, y, width, 46, 6, 6, 'S')
    cells.forEach(([label, value, strong], i) => {
      const cx = MARGIN + cellW * i + cellW / 2
      if (i) doc.line(MARGIN + cellW * i, y + 8, MARGIN + cellW * i, y + 38)
      text(label, cx, y + 18, 8.5, 'normal', MUTED, 'center')
      text(value, cx, y + 35, 12, 'bold', strong ? GREEN : INK, 'center')
    })
    y += 46 + 6
    text('Sisa pembayaran dihitung dari seluruh pembayaran terkonfirmasi sampai kuitansi ini.', MARGIN, y + 6, 8.5, 'normal', MUTED)
    y += 22
  }

  // Tanda tangan. Bila ruang tinggal sedikit, pindah halaman agar tidak terpotong.
  if (y > pageH - 170) {
    doc.addPage()
    y = 64
  }
  y += 6
  text(`Manado, ${formatReceiptDate(data.dateIso)}`, right, y, 10.5, 'normal', INK, 'right')
  y += 10
  if (cap) doc.addImage(cap, 'PNG', right - 150, y, 110, 110, 'cap', 'FAST')

  text('Dibuat otomatis oleh sistem PoliLand setelah pembayaran terkonfirmasi.', pageW / 2, pageH - 32, 8, 'normal', MUTED, 'center')
  return doc.output('blob')
}
