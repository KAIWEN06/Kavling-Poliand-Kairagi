import { computed, onMounted, ref, type Ref } from 'vue'
import type { BarDetail, BarItem } from '@/components/marketing/shared/BarChart.vue'
import { bucketKey, bucketLabel } from '@/composables/useMarketingReport'
import { useRealtimeRefresh } from '@/composables/useRealtimeRefresh'
import { listSpkRequests, listTeamTransactions } from '@/services/marketing/marketingCrmService'
import type { MarketingReport } from '@/services/marketing/marketingCrmService'
import { formatDate, formatRupiah } from '@/utils/marketingStatus'

type Key = 'contract_value' | 'units_sold' | 'spk_approved'
interface Row extends BarDetail { ownerId: string; date: string }

const one = (value: any) => (Array.isArray(value) ? value[0] : value)

/** Grafik laporan beserta rincian transaksi di balik tiap batang. */
export function useReportDetails(report: Ref<MarketingReport | null>, marketingId: () => string | null) {
  const sales = ref<Row[]>([])
  const spks = ref<Row[]>([])

  async function load() {
    // Rincian hanya pelengkap: bila gagal, grafik tetap tampil tanpa tombol rincian.
    try {
      const [tx, spk] = await Promise.all([listTeamTransactions(), listSpkRequests()])
      sales.value = tx.map((t: any) => ({
        key: `t${t.id}`,
        ownerId: one(t.customers)?.marketing_id,
        date: t.booking_date,
        title: one(t.customers)?.full_name ?? '-',
        meta: `Kaveling ${one(t.lots)?.lot_number ?? '-'} · ${formatDate(t.booking_date)}`,
        amount: formatRupiah(Number(t.final_price)),
      }))
      spks.value = spk
        .filter((s: any) => s.status === 'Approved' && s.approved_at)
        .map((s: any) => ({
          key: `s${s.id}`,
          ownerId: one(s.customers)?.marketing_id ?? (s.submission_source === 'Marketing' ? s.marketing_id : null),
          date: s.approved_at,
          title: one(s.customers)?.full_name ?? s.customer_full_name ?? '-',
          meta: `${s.spk_number ?? 'SPK'} · Kaveling ${one(s.lots)?.lot_number ?? '-'} · ${formatDate(s.approved_at)}`,
        }))
    } catch {
      sales.value = []
      spks.value = []
    }
  }

  const witaDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Makassar' })
  const scoped = (rows: Row[]) => {
    const r = report.value
    if (!r) return []
    const team = new Set(r.team.map((m) => m.id))
    const only = marketingId()
    return rows.filter((row) => {
      const day = row.date.length > 10 ? witaDay.format(new Date(row.date)) : row.date
      return team.has(row.ownerId) && (!only || row.ownerId === only) && day >= r.period.from && day <= r.period.to
    })
  }
  const scopedSales = computed(() => scoped(sales.value))
  const scopedSpks = computed(() => scoped(spks.value))

  function trend(key: Key): BarItem[] {
    const r = report.value
    if (!r) return []
    const rows = key === 'spk_approved' ? scopedSpks.value : scopedSales.value
    return r.trend.map((t) => ({
      label: bucketLabel(t.bucket, r.period.bucket),
      value: Number(t[key]),
      details: rows.filter((row) => bucketKey(row.date, r.period.bucket) === t.bucket.slice(0, 10)),
    }))
  }
  const memberDetails = (id: string) => scopedSales.value.filter((row) => row.ownerId === id)

  onMounted(load)
  useRealtimeRefresh(['lot_transactions', 'spk_requests'], load)

  return { trend, memberDetails }
}
