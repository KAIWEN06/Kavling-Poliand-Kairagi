<template>
  <div class="locked-address">
    <dl>
      <div v-for="row in rows" :key="row.label"><dt>{{ row.label }}</dt><dd>{{ row.value }}</dd></div>
    </dl>
    <p>Terkunci selama SPK Anda berjalan. Ada yang keliru? Hubungi tim PoliLand.</p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { AddressValue } from '@/utils/address'

const props = defineProps<{ value: AddressValue }>()

const rows = computed(() => {
  const v = props.value
  const id = v.country_code === 'ID'
  return [
    { label: 'Negara', value: v.country_name },
    { label: id ? 'Provinsi' : 'Province/State', value: v.province_name },
    { label: id ? 'Kabupaten/Kota' : 'City', value: v.city_name },
    { label: id ? 'Kecamatan' : 'District/Area', value: v.district_name },
    { label: 'Desa/Kelurahan', value: v.village_name },
    { label: 'Detail alamat', value: v.street_address },
  ].filter((row) => row.value)
})
</script>

<style scoped>
.locked-address { display: grid; gap: 8px; min-width: 0; padding: 12px; border: 1px dashed var(--border-default); border-radius: 12px; }
dl { display: grid; gap: 8px; margin: 0; }
dt { color: var(--text-secondary); font-size: 12px; font-weight: 600; }
dd { margin: 0; color: var(--text-primary); font-size: 14px; overflow-wrap: anywhere; }
p { margin: 0; color: var(--text-secondary); font-size: 12px; }
</style>
