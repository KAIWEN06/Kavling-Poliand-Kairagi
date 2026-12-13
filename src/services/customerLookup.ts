import { supabase } from '@/services/config/supabase'

/** ID klien per transaksi, untuk daftar yang hanya membawa nomor transaksi. Gagal = nama tidak bisa diketuk. */
export async function customerIdsByTransaction(transactionIds: number[]): Promise<Map<number, number>> {
  if (!transactionIds.length) return new Map()
  try {
    const { data } = await supabase.from('lot_transactions').select('id, customer_id').in('id', transactionIds)
    return new Map((data ?? []).map((row: any) => [Number(row.id), Number(row.customer_id)]))
  } catch {
    return new Map()
  }
}

/** Tanggal batal per transaksi; rincian dari manage-team-user tidak membawanya. Gagal = pakai tanggal pesan. */
export async function cancelledDatesByTransaction(transactionIds: number[]): Promise<Map<number, string>> {
  if (!transactionIds.length) return new Map()
  try {
    const { data } = await supabase.from('lot_transactions').select('id, cancelled_date').in('id', transactionIds)
    return new Map((data ?? []).filter((row: any) => row.cancelled_date).map((row: any) => [Number(row.id), row.cancelled_date as string]))
  } catch {
    return new Map()
  }
}
