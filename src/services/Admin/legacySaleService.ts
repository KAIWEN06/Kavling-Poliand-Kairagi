import { supabase } from '@/services/config/supabase'
import { getAvailableLotsForAdmin } from '@/services/Admin/spkAdminService'
import type { LegacySaleDraft } from '@/utils/legacySale'

const BUCKET = 'payment-proofs'
const DOC_BUCKET = 'spk-client-private-documents'

export type LegacyDocType = 'KTP' | 'KK' | 'NPWP'
export type LegacyDocFiles = Record<LegacyDocType, File | null>
export const emptyLegacyDocs = (): LegacyDocFiles => ({ KTP: null, KK: null, NPWP: null })

/**
 * Simpan dokumen pembeli pada SPK milik penjualan lama. Mengembalikan jenis yang gagal,
 * supaya penjualan yang sudah tersimpan tidak ikut dibatalkan.
 */
export async function attachLegacyDocuments(transactionId: number, docs: LegacyDocFiles): Promise<LegacyDocType[]> {
  const entries = (Object.entries(docs) as Array<[LegacyDocType, File | null]>).filter(([, file]) => file)
  if (!entries.length) return []
  const failed: LegacyDocType[] = []
  const { data: authData } = await supabase.auth.getUser()
  const userId = authData.user?.id
  const { data: spk, error: spkError } = await supabase
    .from('spk_requests').select('id').eq('transaction_id', transactionId).maybeSingle()
  if (!userId || spkError || !spk) return entries.map(([type]) => type)
  for (const [type, file] of entries) {
    const extension = (file!.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '') || 'bin'
    const path = `${userId}/${spk.id}/${type.toLowerCase()}-${crypto.randomUUID()}.${extension}`
    const { error } = await supabase.storage.from(DOC_BUCKET).upload(path, file!, {
      cacheControl: '3600', upsert: false, contentType: file!.type || 'application/octet-stream',
    })
    if (error) { failed.push(type); continue }
    const { error: metaError } = await supabase.from('spk_request_documents').insert({
      spk_request_id: spk.id, document_type: type, file_name: file!.name, file_path: path,
      mime_type: file!.type || null, file_size_bytes: file!.size, uploaded_by: userId,
    })
    if (metaError) {
      await supabase.storage.from(DOC_BUCKET).remove([path])
      failed.push(type)
    }
  }
  return failed
}

export async function loadLegacyOptions() {
  const [lots, customers, marketers, plans] = await Promise.all([
    getAvailableLotsForAdmin(),
    supabase.from('customers').select('id, full_name, phone').order('full_name'),
    supabase.from('profiles').select('id, full_name').in('role', ['marketing', 'marketing_head']).order('full_name'),
    supabase.from('payment_plans').select('id, plan_name, months').order('months'),
  ])
  const failed = customers.error ?? marketers.error ?? plans.error
  if (failed) throw new Error(failed.message)
  return {
    lots,
    customers: (customers.data ?? []) as Array<{ id: number; full_name: string; phone: string | null }>,
    marketers: (marketers.data ?? []) as Array<{ id: string; full_name: string | null }>,
    plans: (plans.data ?? []) as Array<{ id: number; plan_name: string; months: number }>,
  }
}

/** Unggah semua bukti, simpan lewat satu RPC. Bila gagal, berkas yang terunggah dihapus lagi. */
export async function saveLegacySale(
  draft: LegacySaleDraft,
  paymentProofs: Array<File | null>,
  commissionProofs: Array<File | null>,
  documents: LegacyDocFiles = emptyLegacyDocs(),
): Promise<{ id: number; failedDocs: LegacyDocType[] }> {
  const uploaded: string[] = []
  async function upload(folder: string, file: File | null): Promise<string | null> {
    if (!file) return null
    const extension = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '')
    const path = `${folder}/${crypto.randomUUID()}.${extension}`
    const { error } = await supabase.storage.from(BUCKET).upload(path, file, { upsert: false, contentType: file.type })
    if (error) throw new Error(`Bukti gagal diunggah. ${error.message}`)
    uploaded.push(path)
    return path
  }

  try {
    const payments = []
    for (const [index, payment] of draft.payments.entries()) {
      payments.push({ ...payment, proof_path: await upload(`legacy/${draft.lot_id}`, paymentProofs[index] ?? null) })
    }
    const commissions = []
    for (const [index, commission] of draft.commissions.entries()) {
      commissions.push({ ...commission, proof_path: await upload(`commission/legacy-${draft.lot_id}`, commissionProofs[index] ?? null) })
    }
    const installment = draft.payment_method === 'Installment'
    const { data, error } = await supabase.rpc('admin_import_legacy_sale', {
      // Isian kosong dikirim sebagai null supaya database tidak membaca '' sebagai tanggal atau uuid.
      p_data: {
        ...draft,
        marketing_id: draft.marketing_id || null,
        down_payment: installment ? draft.down_payment || 0 : 0,
        ppjb_date: (installment && draft.ppjb_date) || null,
        first_due_date: (installment && draft.first_due_date) || null,
        ajb_date: draft.ajb_date || null,
        sold_date: draft.sold_date || null,
        payments,
        commissions,
      },
    })
    if (error) throw new Error(error.message)
    const id = Number(data)
    // Penjualan sudah tersimpan: bukti tidak boleh dihapus lagi bila dokumen gagal.
    uploaded.length = 0
    const wanted = (Object.keys(documents) as LegacyDocType[]).filter((type) => documents[type])
    const failedDocs = await attachLegacyDocuments(id, documents).catch(() => wanted)
    return { id, failedDocs }
  } catch (error) {
    if (uploaded.length) await supabase.storage.from(BUCKET).remove(uploaded)
    throw error
  }
}

export interface UnlinkedLegacySale {
  transaction_id: number
  marketing_name: string
  lot_number: string
  customer_name: string
}

/** Penjualan lama atas nama pemasar yang belum punya akun. */
export async function listUnlinkedLegacySales(): Promise<UnlinkedLegacySale[]> {
  const { data, error } = await supabase
    .from('legacy_sales')
    .select('transaction_id, marketing_name, lot_transactions(lots(lot_number), customers(full_name))')
    .not('marketing_name', 'is', null)
    .is('linked_at', null)
    .order('marketing_name')
  if (error) throw new Error(error.message)
  return (data ?? []).map((row: any) => ({
    transaction_id: Number(row.transaction_id),
    marketing_name: row.marketing_name,
    lot_number: row.lot_transactions?.lots?.lot_number ?? '-',
    customer_name: row.lot_transactions?.customers?.full_name ?? '-',
  }))
}

export async function linkLegacyMarketing(marketingId: string, transactionIds: number[]): Promise<void> {
  const { error } = await supabase.rpc('admin_link_legacy_marketing', {
    p_marketing_id: marketingId,
    p_transaction_ids: transactionIds,
  })
  if (error) throw new Error(error.message)
}

export interface LegacySaleSummary {
  transaction_id: number
  label: string
  payment_type: string
  categories: string[]
  commissions: string[]
}

/** Semua penjualan lama beserta yang sudah tercatat, untuk melengkapi data. */
export async function listLegacySales(): Promise<LegacySaleSummary[]> {
  const { data, error } = await supabase
    .from('legacy_sales')
    .select('transaction_id, lot_transactions(payment_type, lots(lot_number), customers(full_name))')
    .order('transaction_id', { ascending: false })
  if (error) throw new Error(error.message)
  const ids = (data ?? []).map((row: any) => Number(row.transaction_id))
  if (!ids.length) return []
  const [payments, paid, legacy] = await Promise.all([
    supabase.from('payments').select('transaction_id, payment_category').in('transaction_id', ids).in('status', ['Pending', 'Confirmed']),
    supabase.from('marketing_commissions').select('transaction_id, commission_type').in('transaction_id', ids),
    supabase.from('legacy_commissions').select('transaction_id, commission_type').in('transaction_id', ids),
  ])
  const failed = payments.error ?? paid.error ?? legacy.error
  if (failed) throw new Error(failed.message)
  const by = (rows: any[] | null, key: string, id: number) =>
    [...new Set((rows ?? []).filter((row) => Number(row.transaction_id) === id).map((row) => String(row[key])))]
  return (data ?? []).map((row: any) => {
    const id = Number(row.transaction_id)
    return {
      transaction_id: id,
      label: `${row.lot_transactions?.lots?.lot_number ?? '-'} · ${row.lot_transactions?.customers?.full_name ?? '-'}`,
      payment_type: row.lot_transactions?.payment_type ?? '',
      categories: by(payments.data, 'payment_category', id),
      commissions: [...new Set([...by(paid.data, 'commission_type', id), ...by(legacy.data, 'commission_type', id)])],
    }
  })
}

export interface LegacyEntryPayment { date: string; category: string; amount: number | null; method: string; no_proof_reason: string; file: File | null }
export interface LegacyEntryPenalty { installment_number: number | null; paid_date: string; amount: number | null }
export interface LegacyEntryCommission { type: string; paid_date: string; amount: number | null; note: string; file: File | null }

/** Unggah bukti lalu simpan lewat satu RPC; berkas dihapus lagi bila gagal. */
export async function addLegacyEntries(
  transactionId: number,
  payments: LegacyEntryPayment[],
  commissions: LegacyEntryCommission[],
  penalties: LegacyEntryPenalty[] = [],
): Promise<void> {
  const uploaded: string[] = []
  async function upload(folder: string, file: File | null): Promise<string | null> {
    if (!file) return null
    const extension = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '')
    const path = `${folder}/${crypto.randomUUID()}.${extension}`
    const { error } = await supabase.storage.from(BUCKET).upload(path, file, { upsert: false, contentType: file.type })
    if (error) throw new Error(`Bukti gagal diunggah. ${error.message}`)
    uploaded.push(path)
    return path
  }
  try {
    const paymentRows = []
    for (const { file, ...row } of payments) {
      paymentRows.push({ ...row, proof_path: await upload(`legacy/tx-${transactionId}`, file) })
    }
    const commissionRows = []
    for (const { file, ...row } of commissions) {
      commissionRows.push({ ...row, proof_path: await upload(`commission/legacy-tx-${transactionId}`, file) })
    }
    const { error } = await supabase.rpc('admin_add_legacy_entries', {
      p_transaction_id: transactionId,
      p_data: { payments: paymentRows, commissions: commissionRows, penalties },
    })
    if (error) throw new Error(error.message)
  } catch (error) {
    if (uploaded.length) await supabase.storage.from(BUCKET).remove(uploaded)
    throw error
  }
}
