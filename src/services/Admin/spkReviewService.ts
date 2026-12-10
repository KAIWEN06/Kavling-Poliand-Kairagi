import { ensureAffected } from '@/utils/ensureAffected'
import { supabase } from '@/services/config/supabase'

export interface SPKReviewData {
  request: any
  transaction: any
  schedules: any[]
  commissions: any[]
  history: any[]
}

const fail = (error: { message: string } | null) => {
  if (error) throw new Error(error.message)
}

export async function getSPKReview(
  spkId: number,
  transactionId: number,
): Promise<SPKReviewData> {
  const [request, transaction, schedules, commissions, history] =
    await Promise.all([
      supabase
        .from('spk_requests')
        .select('*, customers(full_name, phone), lots(lot_number, blocks(name)), profiles:marketing_id(full_name)')
        .eq('id', spkId)
        .single(),

      supabase
        .from('lot_transactions')
        .select('*')
        .eq('id', transactionId)
        .single(),

      supabase
        .from('installment_schedules')
        .select('*')
        .eq('transaction_id', transactionId)
        .order('installment_number'),

      supabase
        .from('marketing_commissions')
        .select('*, profiles:marketing_id(full_name)')
        .eq('transaction_id', transactionId)
        .order('commission_type'),

      // Diisi otomatis oleh trigger setiap status SPK berubah.
      supabase
        .from('spk_request_status_history')
        .select('*, profiles:changed_by(full_name)')
        .eq('spk_request_id', spkId)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false }),
    ])

  ;[request, transaction, schedules, commissions, history].forEach(result =>
    fail(result.error),
  )

  if (!request.data || !transaction.data) {
    throw new Error('Data SPK atau transaksi tidak ditemukan.')
  }

  return {
    request: request.data,
    transaction: transaction.data,
    schedules: schedules.data || [],
    commissions: commissions.data || [],
    history: history.data || [],
  }
}

/**
 * Memperbarui satu tanggal jatuh tempo cicilan.
 * Jadwal yang sudah Paid dikunci agar riwayat pembayaran tidak berubah.
 */
export async function updateInstallmentSchedule(
  id: number,
  dueDate: string,
): Promise<void> {
  if (!Number.isInteger(id) || id <= 0) {
    throw new Error('Data jadwal cicilan tidak ditemukan. Muat ulang halaman.')
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
    throw new Error('Tanggal jatuh tempo belum benar.')
  }

  const { data: row, error: readError } = await supabase
    .from('installment_schedules')
    .select('id, status')
    .eq('id', id)
    .single()

  fail(readError)

  if (!row) throw new Error('Jadwal cicilan tidak ditemukan.')
  if (row.status === 'Paid') {
    throw new Error('Pembayaran yang sudah lunas tidak dapat diubah.')
  }

  const { data, error } = await supabase
    .from('installment_schedules')
    .update({
      due_date: dueDate,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .neq('status', 'Paid')
    .select('id')

  fail(error)
  ensureAffected(data, 'Jadwal belum tersimpan. Muat ulang halaman lalu coba lagi.')
}

export const todayWita = () => new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10)

const PROOF_BUCKET = 'payment-proofs'
const PROOF_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']

export function validateCommissionProof(file: File): string {
  if (!PROOF_TYPES.includes(file.type)) return 'Format bukti harus JPG, PNG, WEBP, atau PDF.'
  if (file.size > 5 * 1024 * 1024) return 'Ukuran bukti maksimal 5 MB.'
  return ''
}

/** Unggah bukti transfer lebih dulu, lalu catat pencairan. File dihapus bila pencatatan gagal. */
export async function payMarketingCommission(
  commissionId: number,
  proof: File,
  details: { paidDate: string; bankReference: string; note: string },
) {
  const problem = validateCommissionProof(proof)
  if (problem) throw new Error(problem)

  const extension = proof.name.split('.').pop()?.toLowerCase() || 'jpg'
  const safeExtension = /^[a-z0-9]{2,5}$/.test(extension) ? extension : 'jpg'
  const path = `commission/${commissionId}/${Date.now()}-${crypto.randomUUID()}.${safeExtension}`

  const upload = await supabase.storage
    .from(PROOF_BUCKET)
    .upload(path, proof, { cacheControl: '3600', upsert: false, contentType: proof.type })
  if (upload.error) throw new Error(upload.error.message)

  const { error } = await supabase.rpc('admin_pay_marketing_commission', {
    p_commission_id: commissionId,
    p_proof_path: path,
    p_bank_reference: details.bankReference.trim() || null,
    // Hari ini memakai jam sekarang; tanggal lampau dicatat pukul 12.00 WITA.
    p_paid_at: details.paidDate === todayWita()
      ? new Date().toISOString()
      : new Date(`${details.paidDate}T12:00:00+08:00`).toISOString(),
    p_note: details.note.trim() || null,
  })
  if (error) {
    await supabase.storage.from(PROOF_BUCKET).remove([path])
    throw new Error(error.message)
  }
}

export async function getCommissionProofUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from(PROOF_BUCKET).createSignedUrl(path, 300)
  if (error || !data?.signedUrl) throw new Error(error?.message || 'Bukti transfer tidak dapat dibuka.')
  return data.signedUrl
}
