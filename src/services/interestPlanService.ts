import { supabase } from '@/services/config/supabase'

export interface InterestPlan {
  /** null = belum pasti */
  useDownPayment: boolean | null
  /** payment_plans.id; null bila belum dipilih atau kaveling tidak punya skemanya. */
  planId: number | null
}

/**
 * Rencana cicilan dari minat terbaru, untuk mengisi awal form SPK. null = tidak ada yang dicatat.
 * Klien boleh tanpa customerId karena RLS hanya membuka minatnya sendiri.
 */
export async function getInterestPlan(lotId: number, customerId?: number): Promise<InterestPlan | null> {
  let query = supabase
    .from('customer_interests')
    .select('use_down_payment, plan_id')
    .eq('lot_id', lotId)
    .eq('payment_type', 'Installment')
    .or('use_down_payment.not.is.null,plan_id.not.is.null')
  if (customerId) query = query.eq('customer_id', customerId)
  const { data, error } = await query.order('created_at', { ascending: false }).limit(1)
  // Hanya pengisian awal: bila gagal, form tetap diisi manual.
  const row = error ? null : data?.[0]
  if (!row) return null

  let planId: number | null = null
  if (row.plan_id) {
    const { data: offered } = await supabase
      .from('lot_installments')
      .select('plan_id')
      .eq('lot_id', lotId)
      .eq('plan_id', row.plan_id)
      .limit(1)
    if (offered?.length) planId = Number(row.plan_id)
  }
  return { useDownPayment: row.use_down_payment, planId }
}
