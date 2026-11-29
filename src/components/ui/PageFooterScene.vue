<template>
  <!-- Penutup halaman: bukit dan matahari seperti beranda. Hiasan saja. -->
  <div class="page-footer" aria-hidden="true">
    <SceneBackdrop class="page-footer__scene" height="100%" :sway="false" />
  </div>
</template>

<script setup lang="ts">
import SceneBackdrop from '@/components/ui/SceneBackdrop.vue'
</script>

<style scoped>
/* Bukit memanjang sampai ke belakang tab bar; putih memudar ke krem tanpa garis batas. */
.page-footer {
  position: relative;
  flex: 0 0 auto;
  height: calc(200px + var(--safe-bottom));
  overflow: hidden;
  background: linear-gradient(180deg, var(--surface-primary) 0%, var(--pl-paper) 55%);
}
.page-footer__scene :deep(.sun) {
  top: 0;
  right: -90px;
  width: 260px;
  height: 200px;
  background: radial-gradient(closest-side, rgba(244, 214, 154, 0.7), rgba(244, 214, 154, 0));
}
</style>
