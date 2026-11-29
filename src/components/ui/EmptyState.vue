<template>
  <!-- Pembungkus kompatibilitas: tampilan kini dikelola StatusIllustration. -->
  <StatusIllustration
    :variant="KIND_VARIANT[kind]"
    :title="title"
    :description="description || undefined"
    :size="compact ? 'sm' : 'md'"
  >
    <slot />
  </StatusIllustration>
</template>

<script setup lang="ts">
import StatusIllustration from '@/components/ui/StatusIllustration.vue'
import type { StatusVariant } from '@/components/ui/state/stateRegistry'

export type EmptyKind =
  | 'clients'
  | 'transactions'
  | 'payments'
  | 'spk'
  | 'lots'
  | 'documents'
  | 'notifications'
  | 'generic'

const KIND_VARIANT: Record<EmptyKind, StatusVariant> = {
  clients: 'empty-people',
  transactions: 'empty-transaction',
  payments: 'empty-transaction',
  spk: 'empty-document',
  lots: 'empty-lot',
  documents: 'empty-document',
  notifications: 'empty-notification',
  generic: 'empty-data',
}

/** `kind` memilih ilustrasi. Untuk kode baru, pakai <StatusIllustration>. */
withDefaults(
  defineProps<{
    kind?: EmptyKind
    title: string
    description?: string
    compact?: boolean
  }>(),
  { kind: 'generic', description: '', compact: false },
)
</script>
