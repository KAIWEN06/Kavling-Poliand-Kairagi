import type { jsPDF } from 'jspdf'
import logoUrl from '@/assets/logos/logo.png'
import { contactsService } from '@/services/contactService'

/** Alamat resmi surat dan laporan. Alamat di panel kontak hanya versi pendek untuk situs. */
const OFFICE_ADDRESS = 'Kairagi Dua, Kec. Mapanget, Kota Manado, Sulawesi Utara 96127'
export const LOGO_RATIO = 474 / 526

/** Logo atau kontak yang gagal dimuat tidak boleh menggagalkan dokumen. */
export async function loadLetterhead() {
  const [logo, contacts] = await Promise.all([
    fetch(logoUrl).then(async (res) => (res.ok ? new Uint8Array(await res.arrayBuffer()) : null)).catch(() => null),
    contactsService.getAll().catch(() => []),
  ])
  const contact = (key: string) => String(contacts.find((row) => row.key === key)?.value ?? '').trim()
  return { logo, phone: contact('phone') || contact('whatsapp'), email: contact('email') }
}

/** Kop: logo di kiri, identitas rata tengah di sisanya, ditutup garis ganda. Selesai di y = 130. */
export function drawLetterhead(doc: jsPDF, head: Awaited<ReturnType<typeof loadLetterhead>>, margin: number) {
  const right = doc.internal.pageSize.getWidth() - margin
  if (head.logo) doc.addImage(head.logo, 'PNG', margin, 36, 84, 84 * LOGO_RATIO, 'logo', 'FAST')
  const center = ((head.logo ? margin + 92 : margin) + right) / 2
  const green: [number, number, number] = [30, 77, 43]
  const line = (value: string, baseline: number, size: number, font: 'times' | 'helvetica', style: 'normal' | 'bold', color: [number, number, number]) => {
    doc.setFont(font, style)
    doc.setFontSize(size)
    doc.setTextColor(...color)
    doc.text(value, center, baseline, { align: 'center' })
  }
  line('POLILAND KAIRAGI', 60, 26, 'times', 'bold', green)
  line('KAVLING SIAP BANGUN', 76, 11, 'helvetica', 'bold', green)
  line(OFFICE_ADDRESS, 93, 9, 'helvetica', 'normal', [50, 50, 50])
  line([head.phone && `Telp. ${head.phone}`, head.email && `Email: ${head.email}`].filter(Boolean).join('  |  '), 107, 9, 'helvetica', 'normal', [50, 50, 50])
  doc.setDrawColor(...green)
  doc.setLineWidth(2.5)
  doc.line(margin, 126, right, 126)
  doc.setLineWidth(0.75)
  doc.line(margin, 130, right, 130)
}
