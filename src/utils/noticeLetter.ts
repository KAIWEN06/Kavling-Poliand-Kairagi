import type { ClientNotice } from '@/services/Finance/purchaseCancellationService'
import { drawLetterhead, loadLetterhead } from '@/utils/letterhead'

export const noticeNumber = (notice: ClientNotice) =>
  `${String(notice.id).padStart(3, '0')}/SP${notice.level}/PLK/${notice.sent_date.slice(5, 7)}/${notice.sent_date.slice(0, 4)}`

export const noticeWhatsappText = (notice: ClientNotice) =>
  `*Surat Peringatan ${notice.level}*\nNomor: ${noticeNumber(notice)}\n\n${notice.body}`

export async function buildNoticeLetter(notice: ClientNotice): Promise<Blob> {
  const [{ jsPDF }, letterhead] = await Promise.all([import('jspdf'), loadLetterhead()])

  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const right = doc.internal.pageSize.getWidth() - 56
  const bottom = doc.internal.pageSize.getHeight() - 56
  let y = 56
  const write = (value: string, x: number, size = 11, style: 'normal' | 'bold' = 'normal') => {
    doc.setFont('helvetica', style)
    doc.setFontSize(size)
    for (const line of doc.splitTextToSize(value, right - x) as string[]) {
      if (y > bottom) { doc.addPage(); y = 56 }
      doc.text(line, x, y)
      y += size * 1.5
    }
  }

  drawLetterhead(doc, letterhead, 56)
  y = 130

  y += 32
  doc.setTextColor(20)
  const date = new Date(`${notice.sent_date}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
  write(`Manado, ${date}`, 56)
  y += 8
  write(`Nomor: ${noticeNumber(notice)}`, 56)
  write(`Perihal: Surat Peringatan ${notice.level} atas tunggakan angsuran`, 56)
  y += 16
  write(notice.body ?? '', 56)
  return doc.output('blob')
}
