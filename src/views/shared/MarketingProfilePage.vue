<template>
  <MarketingPageLayout title="Data pemasar" :tab-variant="isHead ? 'head' : 'admin'" show-back :back-route="isHead ? '/kepala-marketing/tim' : '/admin/akses-tim'" @refresh="load()">
    <SkeletonCardList v-if="loading" :count="3" :lines="3" label="Memuat data pemasar" />
    <StatusIllustration v-else-if="error" :variant="resolveErrorVariant(error)" title="Data pemasar gagal dimuat" :on-action="() => load()" />
    <StatusIllustration v-else-if="!member" variant="no-result" size="sm" title="Pemasar tidak ditemukan" description="Akun ini bukan akun pemasar atau sudah tidak ada." />
    <template v-else>
      <header class="who">
        <span class="who__avatar" aria-hidden="true">
          <img v-if="member.photo_url" :src="member.photo_url" alt="" />
          <template v-else>{{ (member.full_name || '?').charAt(0).toUpperCase() }}</template>
        </span>
        <div>
          <h2>{{ member.full_name || 'Tanpa nama' }}</h2>
          <p>{{ member.is_active ? 'Aktif' : 'Nonaktif' }}</p>
        </div>
      </header>

      <section>
        <SectionHeader title="Kontak" />
        <dl class="rows">
          <div><dt>Telepon</dt><dd><a v-if="member.phone" :href="`tel:${member.phone}`">{{ member.phone }}</a><template v-else>Belum diisi</template></dd></div>
          <div><dt>WhatsApp</dt><dd><a v-if="waNumber" :href="`https://wa.me/${waNumber}`" target="_blank" rel="noopener">{{ member.whatsapp_phone }}</a><template v-else>{{ member.whatsapp_phone || 'Belum diisi' }}</template></dd></div>
          <div><dt>Email</dt><dd><a v-if="member.email" :href="`mailto:${member.email}`">{{ member.email }}</a><template v-else>Belum diisi</template></dd></div>
        </dl>
      </section>

      <section>
        <SectionHeader title="Alamat" />
        <dl v-if="addressRows.length" class="rows">
          <div v-for="[label, value] in addressRows" :key="label"><dt>{{ label }}</dt><dd>{{ value }}</dd></div>
        </dl>
        <p v-else class="empty">Belum diisi</p>
      </section>

      <section>
        <SectionHeader title="Kepegawaian" />
        <dl class="rows">
          <div v-if="member.employee_code"><dt>Kode pemasar</dt><dd>{{ member.employee_code }}</dd></div>
          <div><dt>Tanggal bergabung</dt><dd>{{ joined }}</dd></div>
        </dl>
      </section>

      <RouterLink v-if="isHead" class="clients-link" :to="`/kepala-marketing/clients?marketing=${member.id}`">Lihat klien yang ditangani</RouterLink>
    </template>
  </MarketingPageLayout>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { onIonViewWillEnter } from '@ionic/vue'
import MarketingPageLayout from '@/components/marketing/shared/MarketingPageLayout.vue'
import SectionHeader from '@/components/ui/SectionHeader.vue'
import StatusIllustration from '@/components/ui/StatusIllustration.vue'
import SkeletonCardList from '@/components/ui/skeletons/SkeletonCardList.vue'
import { resolveErrorVariant } from '@/components/ui/state/stateRegistry'
import { getMarketingDirectory, type MarketingContact } from '@/services/marketingDirectoryService'
import { normalizeWhatsappNumber } from '@/utils/marketingStatus'

const route = useRoute()
/* Disimpan sekali: rute berubah lebih dulu daripada halaman Ionic yang masih terlihat. */
const id = String(route.params.id)
const isHead = route.path.startsWith('/kepala-marketing')

const member = ref<MarketingContact | null>(null)
const loading = ref(true)
const error = ref('')

const waNumber = computed(() => normalizeWhatsappNumber(member.value?.whatsapp_phone))
const addressRows = computed(() => {
  const m = member.value
  if (!m) return []
  /* Data lama hanya punya satu baris alamat. */
  const rows: Array<[string, string | null]> = m.province_name
    ? [['Detail alamat', m.street_address], ['Desa/Kelurahan', m.village_name], ['Kecamatan', m.district_name], ['Kabupaten/Kota', m.city_name], ['Provinsi', m.province_name], ['Negara', m.country_name]]
    : [['Alamat', m.address]]
  return rows.filter((row): row is [string, string] => Boolean(row[1]))
})
const joined = computed(() => member.value?.join_date
  ? new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(member.value.join_date))
  : 'Belum diisi')

async function load() {
  error.value = ''
  try {
    member.value = (await getMarketingDirectory(id))[0] ?? null
  } catch (cause) {
    error.value = (cause as Error).message
  } finally {
    loading.value = false
  }
}

onIonViewWillEnter(load)
</script>

<style scoped>
.who { display: flex; align-items: center; gap: 14px; }
.who__avatar { display: grid; flex: 0 0 64px; height: 64px; place-items: center; overflow: hidden; border-radius: 50%; background: var(--green-50); color: var(--poliland-green); font-size: 1.5rem; font-weight: 700; }
.who__avatar img { width: 100%; height: 100%; object-fit: cover; }
.who h2 { margin: 0; font-family: var(--font-display); font-size: 1.375rem; overflow-wrap: anywhere; }
.who p, .empty { margin: 2px 0 0; color: var(--text-secondary); font-size: 0.8125rem; }
.rows { margin: 0; }
.rows div { display: flex; min-height: 44px; align-items: center; justify-content: space-between; gap: 16px; border-bottom: 1px solid var(--border-default); }
.rows dt { color: var(--text-secondary); font-size: 0.8125rem; }
.rows dd { min-width: 0; margin: 0; font-size: 0.875rem; font-weight: 600; text-align: right; overflow-wrap: anywhere; }
.rows a { display: inline-flex; min-height: 44px; align-items: center; color: var(--poliland-green); }
.clients-link { display: flex; min-height: 44px; align-items: center; justify-content: center; border: 1px solid var(--border-default); border-radius: var(--radius-control); color: var(--poliland-green); font-weight: 700; text-decoration: none; }
.clients-link:active { opacity: 0.6; }
</style>
