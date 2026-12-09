import { onMounted, ref } from 'vue'
import { supabase } from '@/services/config/supabase'
import { useRealtimeRefresh } from '@/composables/useRealtimeRefresh'

export type AdminBadgeCounts = Partial<Record<'pembayaran' | 'spk' | 'survei' | 'ulasan', number>>

/**
 * Jumlah pekerjaan Admin yang menunggu keputusan, untuk lencana pada menu.
 * Hanya dihitung (tanpa mengambil baris). Gagal memuat: lencana tidak tampil,
 * bukan angka 0 yang menyesatkan.
 */
export function useAdminTaskBadges() {
  const counts = ref<AdminBadgeCounts>({})
  const head = { count: 'exact' as const, head: true }

  async function load() {
    const [payments, spk, survey, reviews] = await Promise.all([
      supabase.from('payments').select('id', head).eq('status', 'Pending'),
      supabase.from('spk_requests').select('id', head).in('status', ['Submitted', 'Under Review']),
      supabase.from('survey_requests').select('id', head).eq('status', 'pending'),
      supabase.from('customer_reviews').select('id', head).eq('status', 'pending'),
    ])
    const next: AdminBadgeCounts = {}
    if (!payments.error) next.pembayaran = payments.count ?? 0
    if (!spk.error) next.spk = spk.count ?? 0
    if (!survey.error) next.survei = survey.count ?? 0
    if (!reviews.error) next.ulasan = reviews.count ?? 0
    counts.value = { ...counts.value, ...next }
  }

  onMounted(() => { void load().catch(() => undefined) })
  useRealtimeRefresh(['payments', 'spk_requests', 'survey_requests', 'customer_reviews'], load)

  return { counts }
}
