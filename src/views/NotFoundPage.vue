<template>
  <ion-page>
    <ion-content :fullscreen="true">
      <PublicStateScreen
        mark="404"
        title="Halaman tidak ditemukan"
        description="Alamat yang Anda buka tidak ada atau sudah dipindahkan."
        action-label="Kembali ke Beranda"
        @action="goToHome"
      />
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { IonPage, IonContent } from '@ionic/vue'
import { useBackTo } from '@/composables/useSmartBack'
import PublicStateScreen from '@/components/ui/PublicStateScreen.vue'

const backTo = useBackTo()
const goToHome = () => backTo('/home')
</script>
