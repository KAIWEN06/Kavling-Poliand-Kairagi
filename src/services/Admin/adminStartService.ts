import { supabase } from '@/services/config/supabase'

export interface AdminStartProgress {
  hasBankAccount: boolean
  hasMarketer: boolean
  hasReviewedSpk: boolean
}

/** Langkah awal Admin: cukup tahu "sudah ada atau belum", jadi hanya dihitung. */
export async function getAdminStartProgress(): Promise<AdminStartProgress> {
  const head = { count: 'exact' as const, head: true }
  const [banks, marketers, reviewed] = await Promise.all([
    supabase.from('bank_accounts').select('id', head).eq('is_active', true).limit(1),
    supabase.from('profiles').select('id', head).in('role', ['marketing', 'marketing_head']).limit(1),
    supabase.from('spk_requests').select('id', head).not('reviewed_at', 'is', null).limit(1),
  ])
  const error = banks.error ?? marketers.error ?? reviewed.error
  if (error) throw error
  return {
    hasBankAccount: (banks.count ?? 0) > 0,
    hasMarketer: (marketers.count ?? 0) > 0,
    hasReviewedSpk: (reviewed.count ?? 0) > 0,
  }
}
