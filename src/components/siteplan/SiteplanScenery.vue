<template>
  <!--
    Lanskap adalah gambar jadi (npm run scenery). Jangan merakitnya di HP: merender
    ribuan bentuk ke canvas saat denah dibuka membekukan layar muat.
  -->
  <svg
    class="scenery"
    viewBox="0 0 1252 1257"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    focusable="false"
  >
    <image
      :href="scenery"
      :x="SCENERY_BOX.x"
      :y="SCENERY_BOX.y"
      :width="SCENERY_BOX.size"
      :height="SCENERY_BOX.size"
    />
  </svg>
</template>

<script setup lang="ts">
import scenery from '../../assets/siteplan/scenery.webp'
import { SCENERY_BOX } from '../../utils/siteplanSceneryBox'
</script>

<style scoped>
.scenery {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
  pointer-events: none;
  /* Lanskap sengaja meluber ke luar kotak gambar; .map-viewport yang memotong. */
  overflow: visible;
}
</style>
