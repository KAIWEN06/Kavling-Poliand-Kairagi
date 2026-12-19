import { addressFromRecord, composeFullAddress } from '@/utils/address'
import { supabase } from '@/services/config/supabase'
import { getCustomerIdentity } from '@/services/customerIdentityService'
import { bankAccountService } from '@/services/Finance/bankAccountService'

/** Semua isi kuitansi, sudah dalam bentuk teks siap cetak. */
export type ReceiptData = {
  paymentId: number
  number: string
  dateIso: string
  buyerName: string
  buyerNik: string
  buyerAddress: string
  amount: number
  penalty: number
  purpose: string
  lot: string
  block: string
  area: string
  spkNumber: string
  method: string
  lotPrice: number | null
  totalPaid: number | null
  balance: number | null
  buyerPhone: string
}

const CATEGORY: Record<string, string> = {
  Booking: 'Tanda jadi',
  'Down Payment': 'Uang muka (DP)',
  Installment: 'Cicilan',
  'Cash Purchase': 'Pembayaran tunai',
  Other: 'Pembayaran',
}

const MAKASSAR_PARTS = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Makassar', year: 'numeric', month: '2-digit', day: '2-digit' })

/** Tanggal kalender (YYYY-MM-DD) dari kolom date maupun timestamp, memakai waktu Makassar. */
function calendarDay(value: string | null | undefined): string {
  if (!value) return ''
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : MAKASSAR_PARTS.format(date)
}

export function receiptNumber(paymentId: number, dateIso: string): string {
  const [year, month] = dateIso.split('-')
  return `KW/KVL/${year}/${month}/${String(paymentId).padStart(3, '0')}`
}

const rupiah = (value: number) => `Rp ${Math.round(value).toLocaleString('id-ID')}`

function purposeOf(category: string, numbers: number[], months: number | null, lotCount: string): string {
  const base = CATEGORY[category] ?? 'Pembayaran'
  if (category === 'Installment' && numbers.length) {
    const label = numbers.length === 1 ? `ke-${numbers[0]}` : `ke-${numbers[0]} s.d. ke-${numbers[numbers.length - 1]}`
    return `Cicilan ${label}${months ? ` dari ${months}` : ''} pembelian ${lotCount}`
  }
  if (category === 'Cash Purchase') return `Pembayaran tunai pembelian ${lotCount}`
  return `${base} pembelian ${lotCount}`
}

/** Alamat di data pembeli lebih baru daripada salinan di SPK, jadi dipakai lebih dulu. */
function buyerAddress(customer: any, spk: any): string {
  const stored = String(customer?.address ?? '').trim()
  if (stored) return stored
  const composed = customer ? composeFullAddress(addressFromRecord(customer)).trim() : ''
  return composed || String(spk?.customer_address ?? '').trim() || '-'
}

/** Hanya pembayaran berstatus Confirmed yang boleh dibuatkan kuitansi. */
export async function loadReceiptData(paymentId: number): Promise<ReceiptData> {
  const { data: payment, error } = await supabase.from('payments').select('*').eq('id', paymentId).single()
  if (error) throw error
  if (payment.status !== 'Confirmed') throw new Error('Kuitansi tersedia setelah pembayaran terkonfirmasi.')

  const [customer, lot, spk, transaction, allocations, group, banks] = await Promise.all([
    payment.customer_id
      ? supabase.from('customers').select('id, full_name, phone, whatsapp_phone, address, country_code, country_name, province_code, province_name, city_code, city_name, district_code, district_name, village_code, village_name, street_address').eq('id', payment.customer_id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    payment.lot_id
      ? supabase.from('lots').select('lot_number, area, dimension, blocks(name, code)').eq('id', payment.lot_id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    // Cicilan hanya tertaut ke transaksi, jadi SPK dicari lewat spk_request_id, transaksi, lalu SPK terbaru pembeli.
    payment.spk_request_id
      ? supabase.from('spk_requests').select('*').eq('id', payment.spk_request_id).maybeSingle()
      : payment.transaction_id
        ? supabase.from('spk_requests').select('*').eq('transaction_id', payment.transaction_id).order('id', { ascending: false }).limit(1).maybeSingle()
        : payment.customer_id
          ? supabase.from('spk_requests').select('*').eq('customer_id', payment.customer_id).order('id', { ascending: false }).limit(1).maybeSingle()
          : Promise.resolve({ data: null, error: null }),
    payment.transaction_id
      ? supabase.from('lot_transactions').select('final_price, months').eq('id', payment.transaction_id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    supabase.from('payment_allocations').select('installment_schedules(installment_number)').eq('payment_id', paymentId),
    payment.transaction_id
      ? supabase.from('payments').select('id, amount').eq('transaction_id', payment.transaction_id).eq('status', 'Confirmed').lte('id', paymentId)
      : payment.spk_request_id
        ? supabase.from('payments').select('id, amount').eq('spk_request_id', payment.spk_request_id).eq('status', 'Confirmed').lte('id', paymentId)
        : Promise.resolve({ data: [{ id: paymentId, amount: payment.amount }], error: null }),
    bankAccountService.getActiveBankAccounts().catch(() => []),
  ])
  for (const result of [customer, lot, spk, transaction, allocations, group]) if (result.error) throw result.error

  const identity = customer.data?.id ? await getCustomerIdentity(Number(customer.data.id)).catch(() => null) : null
  const numbers = (allocations.data ?? [])
    .map((row: any) => Number(row.installment_schedules?.installment_number))
    .filter((n) => Number.isInteger(n) && n > 0)
    .sort((a, b) => a - b)

  const dateIso = calendarDay(payment.payment_date) || calendarDay(payment.verified_at) || calendarDay(payment.created_at)
  const lotRow: any = lot.data
  const spkRow: any = spk.data
  const lotPrice = Number(transaction.data?.final_price ?? spkRow?.lot_price_snapshot ?? 0) || null
  const totalPaid = (group.data ?? []).reduce((sum: number, row: any) => sum + Number(row.amount ?? 0), 0)
  const amount = Number(payment.amount ?? 0)
  const block = lotRow?.blocks?.name ?? lotRow?.blocks?.code ?? ''
  const lotCount = '1 (satu) bidang tanah kaveling siap bangun'

  const methodText = String(payment.payment_method ?? '').trim()
  const bank = banks.find((item: any) => item.is_primary) ?? banks[0]
  const method = /transfer/i.test(methodText) && bank
    ? `${methodText} ke ${bank.bank_name} no. rek. ${bank.account_number} a.n. ${bank.account_holder}`
    : methodText || 'Tidak dicantumkan'

  return {
    paymentId,
    number: receiptNumber(paymentId, dateIso),
    dateIso,
    buyerName: String(customer.data?.full_name ?? spkRow?.customer_full_name ?? '-'),
    buyerNik: identity?.identity?.nik?.trim() || '-',
    buyerAddress: buyerAddress(customer.data, spkRow),
    amount,
    penalty: Number(payment.penalty_amount ?? 0),
    purpose: purposeOf(payment.payment_category, numbers, transaction.data?.months ?? null, lotCount),
    lot: String(lotRow?.lot_number ?? '-'),
    block: block || '-',
    area: lotRow?.area != null ? `${Number(lotRow.area)} m²${lotRow.dimension ? ` (${lotRow.dimension})` : ''}` : '-',
    spkNumber: String(spkRow?.spk_number ?? '').trim(),
    method,
    lotPrice,
    totalPaid: lotPrice ? totalPaid : null,
    balance: lotPrice ? Math.max(lotPrice - totalPaid, 0) : null,
    buyerPhone: String(customer.data?.whatsapp_phone || customer.data?.phone || ''),
  }
}

export { rupiah as receiptRupiah }
