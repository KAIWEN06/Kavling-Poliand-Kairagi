<template>
  <ion-page class="pl-surface legal-page">
    <ion-content :fullscreen="true">
      <main class="lg-shell">
        <PageHeader :title="doc.title" :subtitle="`Diperbarui ${doc.updated}`" show-back />
        <p class="lg-intro">{{ doc.intro }}</p>

        <section v-for="(section, i) in doc.sections" :key="section.heading" class="lg-section">
          <h2>{{ i + 1 }}. {{ section.heading }}</h2>
          <p v-for="text in section.paragraphs" :key="text">{{ text }}</p>
          <ul v-if="section.items">
            <li v-for="item in section.items" :key="item">{{ item }}</li>
          </ul>
        </section>

        <nav class="lg-other" aria-label="Dokumen lain">
          <RouterLink :to="otherLink.to" replace>{{ otherLink.label }}</RouterLink>
        </nav>
      </main>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { IonContent, IonPage } from '@ionic/vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { ACCOUNT_DELETION, PRIVACY, TERMS } from '@/content/legalContent'

const route = useRoute()
const isPrivacy = computed(() => route.meta.doc !== 'terms')
const doc = computed(() =>
  route.meta.doc === 'deletion' ? ACCOUNT_DELETION : isPrivacy.value ? PRIVACY : TERMS,
)
const otherLink = computed(() =>
  isPrivacy.value
    ? { to: '/syarat-ketentuan', label: 'Baca Syarat dan Ketentuan' }
    : { to: '/kebijakan-privasi', label: 'Baca Kebijakan Privasi' },
)
</script>

<style scoped>
.lg-shell {
  box-sizing: border-box;
  max-width: 640px;
  margin: 0 auto;
  padding: 0 20px calc(32px + env(safe-area-inset-bottom));
  color: var(--text-primary);
}

.lg-intro {
  margin: 0 0 8px;
  color: var(--text-secondary);
  font: 400 14px/1.6 var(--font-ui);
}

.lg-section { margin-top: 24px; }

.lg-section h2 {
  margin: 0 0 8px;
  font: 600 17px/1.3 var(--font-display);
}

.lg-section p,
.lg-section li {
  margin: 0 0 8px;
  color: var(--text-secondary);
  font: 400 14px/1.6 var(--font-ui);
}

.lg-section ul { margin: 0; padding-left: 20px; }

.lg-other { margin-top: 32px; }

.lg-other a {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: var(--poliland-green);
  font: 600 14px/1 var(--font-ui);
  text-decoration: underline;
  text-underline-offset: 3px;
}
</style>
