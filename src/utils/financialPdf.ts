import logoUrl from '@/assets/logos/logo.png'
import { formatInstallmentRange } from '@/utils/installmentFormat'
import type { CashflowEntry, CashflowTotals, ReportPeriod } from '@/utils/financialCashflow'

type Cell = string | number

export interface PdfSection {
  title: string
  head: string[]
  body: Cell[][]
  /** indeks kolom yang rata kanan (nominal) */
  rightAlign?: number[]
}

export interface PdfReportInput {
  title: string
  subtitle: string
  /** pasangan label-nilai yang tampil sebagai kartu ringkasan di bagian atas */
  summary?: Array<[string, string]>
  sections: PdfSection[]
}

export const formatPdfRupiah = (value: number) => `Rp ${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(value)}`
const shortDate = (value: string) => new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
  .format(new Date(`${value.slice(0, 10)}T00:00:00Z`))

const SOURCE_LABELS: Record<string, string> = {
  payments: 'Pembayaran',
  payment_penalties: 'Denda cicilan',
  booking_fee_refunds: 'Pengembalian tanda jadi',
  purchase_refunds: 'Pengembalian dana pembelian',
  marketing_commissions: 'Komisi marketing',
  financial_reversal: 'Pembayaran dibatalkan',
}
const CATEGORY_LABELS: Record<string, string> = {
  Booking: 'Tanda Jadi', 'Down Payment': 'Uang Muka', Installment: 'Cicilan',
  'Cash Purchase': 'Pembelian Tunai', Penalty: 'Denda keterlambatan', Other: 'Lainnya', Unclassified: 'Belum Dikategorikan',
}

export function buildCashflowPdfInput(entries: CashflowEntry[], totals: CashflowTotals, period: Pick<ReportPeriod, 'label' | 'start' | 'end'>, generatedAt: string, partyName: (entry: CashflowEntry) => string = () => '-'): PdfReportInput {
  const sorted = [...entries].sort((a, b) => a.occurred_on.localeCompare(b.occurred_on) || a.id - b.id)
  return {
    title: 'Laporan Uang Masuk dan Keluar',
    subtitle: `Periode: ${period.label} (${shortDate(period.start)} - ${shortDate(period.end)})  |  Dicetak: ${generatedAt}`,
    summary: [
      ['Uang masuk', formatPdfRupiah(totals.grossIncome)],
      ['Uang keluar', formatPdfRupiah(totals.totalExpenses)],
      ['Dikembalikan ke pembeli', formatPdfRupiah(totals.refundExpenses)],
      ['Selisih', formatPdfRupiah(totals.netCashFlow)],
    ],
    sections: [{
      title: `Daftar transaksi (${sorted.length})`,
      head: ['Tanggal', 'Masuk/Keluar', 'Jenis', 'Dari / kepada', 'Sumber', 'Referensi bank', 'Jumlah'],
      body: sorted.map((e) => [
        shortDate(e.occurred_on),
        e.flow_direction === 'inflow' ? 'Masuk' : 'Keluar',
        e.installment_numbers?.length ? formatInstallmentRange(e.installment_numbers, e.installment_total) : (CATEGORY_LABELS[e.category] ?? e.category),
        partyName(e),
        `${SOURCE_LABELS[e.source_table] ?? e.source_table} #${e.source_id}`,
        e.bank_reference || '-',
        `${e.flow_direction === 'inflow' ? '+' : '-'}${formatPdfRupiah(e.amount)}`,
      ]),
      rightAlign: [6],
    }],
  }
}

const LOGO_RATIO = 474 / 526
const PAD = 4

export async function buildReportPdf(input: PdfReportInput): Promise<Blob> {
  const [{ jsPDF, GState }, { default: autoTable }, logo] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
    // Logo gagal dimuat tidak boleh menggagalkan laporan.
    fetch(logoUrl).then(async (res) => (res.ok ? new Uint8Array(await res.arrayBuffer()) : null)).catch(() => null),
  ])
  // Tabel berkolom banyak dicetak mendatar supaya tiap sel muat satu baris.
  const landscape = input.sections.some((section) => section.head.length >= 6)
  const doc = new jsPDF({ unit: 'pt', format: 'a4', orientation: landscape ? 'landscape' : 'portrait' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const margin = 40
  const width = pageWidth - margin * 2
  const center = pageWidth / 2
  const green: [number, number, number] = [30, 77, 43]
  const gold: [number, number, number] = [184, 148, 62]
  const addLogo = (x: number, y: number, w: number) => {
    if (logo) doc.addImage(logo, 'PNG', x, y, w, w * LOGO_RATIO, 'logo', 'FAST')
  }
  const text = (value: string, x: number, y: number, size: number, style: 'normal' | 'bold', color: [number, number, number], align: 'left' | 'center' | 'right' = 'left') => {
    doc.setFont('helvetica', style)
    doc.setFontSize(size)
    doc.setTextColor(...color)
    // Teks panjang diperkecil, bukan dipatahkan ke baris kedua.
    const natural = doc.getTextWidth(value)
    if (natural > width) doc.setFontSize((size * width) / natural)
    doc.text(value, x, y, { align })
  }

  // Kop surat
  addLogo(margin, 24, 74)
  text('POLILAND KAIRAGI', center, 48, 20, 'bold', green, 'center')
  text('Kavling Siap Bangun', center, 64, 10, 'normal', [70, 70, 70], 'center')
  text('Kairagi Dua, Kota Manado, Sulawesi Utara  |  www.kavlingpolilandkairagi.com', center, 78, 9, 'normal', [90, 90, 90], 'center')
  doc.setDrawColor(...green)
  doc.setLineWidth(2)
  doc.line(margin, 98, pageWidth - margin, 98)
  doc.setDrawColor(...gold)
  doc.setLineWidth(0.8)
  doc.line(margin, 102, pageWidth - margin, 102)

  text(input.title.toUpperCase(), center, 124, 13, 'bold', green, 'center')
  text(input.subtitle, center, 139, 9, 'normal', [90, 90, 90], 'center')

  let y = 154
  if (input.summary?.length) {
    const gap = 8
    const cardW = (width - gap * (input.summary.length - 1)) / input.summary.length
    input.summary.forEach(([label, value], i) => {
      const x = margin + i * (cardW + gap)
      doc.setDrawColor(225)
      doc.setLineWidth(0.5)
      doc.setFillColor(248, 246, 240)
      doc.roundedRect(x, y, cardW, 46, 6, 6, 'FD')
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(8)
      doc.setTextColor(90)
      doc.text(label, x + 8, y + 16)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(11)
      doc.setTextColor(30)
      const natural = doc.getTextWidth(value)
      if (natural > cardW - 16) doc.setFontSize((11 * (cardW - 16)) / natural)
      doc.text(value, x + 8, y + 34)
    })
    y += 66
  }

  for (const section of input.sections) {
    if (y > pageHeight - 100) { doc.addPage(); y = 50 }
    text(section.title, margin, y, 11, 'bold', [30, 30, 30])
    const right = new Set(section.rightAlign ?? [])
    const body = section.body.map((row) => row.map(String))

    // Perbesar/perkecil huruf sampai lebar asli semua kolom muat di halaman.
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    const natural = section.head.reduce((sum, head, col) => {
      doc.setFont('helvetica', 'bold')
      let max = doc.getTextWidth(head)
      doc.setFont('helvetica', 'normal')
      for (const row of body) max = Math.max(max, doc.getTextWidth(row[col] ?? ''))
      return sum + max
    }, 0)
    const fontSize = Math.max(6, Math.min(9, (10 * (width - section.head.length * PAD * 2 - 2)) / natural))

    autoTable(doc, {
      startY: y + 8,
      head: [section.head],
      body: body.length
        ? body
        : [[{ content: 'Tidak ada data pada periode ini.', colSpan: section.head.length, styles: { halign: 'center', textColor: 100 } }]],
      margin: { left: margin, right: margin, top: 40, bottom: 40 },
      theme: 'striped',
      styles: { fontSize, cellPadding: PAD, overflow: 'linebreak', valign: 'middle' },
      headStyles: { fillColor: green, textColor: 255, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [250, 248, 243] },
      rowPageBreak: 'avoid',
      didParseCell: (data) => {
        if (right.has(data.column.index) && data.cell.colSpan === 1) data.cell.styles.halign = 'right'
      },
    })
    y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y) + 24
  }

  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    // Tanda air digambar terakhir dengan opasitas rendah agar tidak tertutup isian tabel.
    doc.saveGraphicsState()
    doc.setGState(new GState({ opacity: 0.09 }))
    addLogo(center - 170, (pageHeight - 340 * LOGO_RATIO) / 2, 340)
    doc.restoreGraphicsState()
    text('Dokumen ini dibuat otomatis oleh PoliLand Kairagi.', margin, pageHeight - 18, 8, 'normal', [100, 100, 100])
    text(`Halaman ${i} dari ${pages}`, pageWidth - margin, pageHeight - 18, 8, 'normal', [100, 100, 100], 'right')
  }
  return doc.output('blob')
}
