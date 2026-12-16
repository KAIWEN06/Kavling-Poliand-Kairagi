import { computed, ref } from 'vue'
import { getAdminSPKRequests, type AdminSPKRequest } from '@/services/Admin/spkAdminService'
import { loadPaymentInstallmentInfo, type PaymentInstallmentInfo } from '@/services/Finance/paymentInstallmentInfo'
import { customerService } from '@/services/marketing/customerService'

export function formatCurrency(value: number) {
  return `Rp ${value.toLocaleString('id-ID')}`
}

/**
 * Data pembeli, pembayaran tertunda, dan SPK untuk widget Beranda Admin.
 * Tidak memuat apa pun sendiri: halaman memanggil `loadBuyerData` setelah tahu role-nya boleh melihat widget yang memakainya.
 */
export function useAdminBuyerData() {
  const buyerDataLoading = ref(true)
  const buyerDataError = ref('')
  const dashboardCustomers = ref<any[]>([])
  const pendingSpks = ref<AdminSPKRequest[]>([])
  const spkError = ref('')
  const installmentInfo = ref(new Map<number, PaymentInstallmentInfo>())

  const pendingPayments = computed(() => dashboardCustomers.value.flatMap((customer) =>
    (customer.payments ?? [])
      .filter((payment: any) => payment.status === 'Pending')
      .map((payment: any) => ({ customer, payment })),
  ))

  async function loadPendingSpks() {
    try {
      const requests = await getAdminSPKRequests()
      pendingSpks.value = requests.filter((spk) => spk.status === 'Submitted' || spk.status === 'Under Review')
      spkError.value = ''
    } catch (error) {
      spkError.value = error instanceof Error ? error.message : 'Pengajuan SPK belum dapat dimuat.'
    }
  }

  async function loadBuyerData(silent = false) {
    if (!silent) buyerDataLoading.value = true
    if (!silent) {
      buyerDataError.value = ''
      spkError.value = ''
    }
    try {
      const [customers] = await Promise.all([
        customerService.getAdminCustomers(),
        loadPendingSpks(),
      ])
      dashboardCustomers.value = customers
      buyerDataError.value = ''
      installmentInfo.value = await loadPaymentInstallmentInfo(
        pendingPayments.value
          .filter(({ payment }) => payment.payment_category === 'Installment')
          .map(({ payment }) => Number(payment.id)),
      )
    } catch (error) {
      if (!silent) buyerDataError.value = error instanceof Error ? error.message : 'Data pembeli belum dapat dimuat.'
    } finally {
      buyerDataLoading.value = false
    }
  }

  return {
    buyerDataLoading,
    buyerDataError,
    dashboardCustomers,
    pendingSpks,
    spkError,
    installmentInfo,
    pendingPayments,
    loadBuyerData,
  }
}

export type AdminBuyerData = ReturnType<typeof useAdminBuyerData>
