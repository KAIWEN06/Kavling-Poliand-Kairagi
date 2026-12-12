import { onMounted, ref } from 'vue'
import { useRealtimeRefresh } from '@/composables/useRealtimeRefresh'
import { getTeamMembers, listPayments, listSpkRequests } from '@/services/marketing/marketingCrmService'

export type MarketingBadgeCounts = Partial<Record<'pembayaran' | 'spk', number>>

/**
 * Jumlah yang masih menunggu Admin untuk lencana menu pemasar. Penyaringannya sama dengan
 * halaman Pembayaran dan Status SPK, jadi angkanya cocok saat dibuka.
 * Gagal memuat: lencana tidak tampil, bukan angka 0 yang menyesatkan.
 */
export function useMarketingTaskBadges() {
  const counts = ref<MarketingBadgeCounts>({})

  async function load() {
    const [team, payments, spks] = await Promise.allSettled([getTeamMembers(), listPayments(), listSpkRequests()])
    if (team.status === 'rejected') return
    const ids = new Set(team.value.map((member) => member.id))
    const mine = (row: { owner_id?: string | null }) => Boolean(row.owner_id && ids.has(row.owner_id))
    const next: MarketingBadgeCounts = {}
    if (payments.status === 'fulfilled') {
      next.pembayaran = payments.value.filter((row) => mine(row) && row.status === 'Pending').length
    }
    if (spks.status === 'fulfilled') {
      next.spk = spks.value.filter((row) => mine(row) && (row.status === 'Submitted' || row.status === 'Under Review')).length
    }
    counts.value = { ...counts.value, ...next }
  }

  onMounted(() => { void load() })
  useRealtimeRefresh(['payments', 'spk_requests'], load)

  return { counts }
}
