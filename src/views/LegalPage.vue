<template>
  <ion-page class="pl-surface legal-page">
    <ion-content :fullscreen="true">
      <main class="lg-shell">
        <PageHeader :title="doc.title" :subtitle="`Diperbarui ${doc.updated}`" show-back />
        <p class="lg-intro">{{ doc.intro }}</p>

        <details :key="doc.title" class="lg-toc">
          <summary>Daftar isi</summary>
          <ol>
            <li v-for="(section, i) in doc.sections" :key="section.heading">
              <button type="button" @click="jumpTo(i, $event)">
                <span>{{ i + 1 }}.</span>{{ section.heading }}
              </button>
            </li>
          </ol>
        </details>

        <section v-for="(section, i) in doc.sections" :key="section.heading" class="lg-section">
          <h2 :id="`bagian-${i + 1}`" tabindex="-1">
            <span class="lg-num">{{ i + 1 }}.</span>{{ section.heading }}
          </h2>
          <p v-for="text in section.paragraphs" :key="text">{{ text }}</p>
          <ul v-if="section.items">
            <li v-for="(item, n) in section.items" :key="n">
              <template v-if="typeof item === 'string'">{{ item }}</template>
              <template v-else><strong>{{ item.term }}:</strong> {{ item.text }}</template>
            </li>
          </ul>
          <p v-if="section.note" class="lg-note">{{ section.note }}</p>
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

/* Dicari di halaman yang sama: Ionic bisa menyimpan dua dokumen di DOM sekaligus. */
function jumpTo(index: number, event: Event) {
  const shell = (event.target as HTMLElement).closest('.lg-shell')
  const heading = shell?.querySelector<HTMLElement>(`#bagian-${index + 1}`)
  if (!heading) return
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  heading.focus({ preventScroll: true })
  heading.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
}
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
  margin: 0 0 16px;
  color: var(--text-primary);
  font: 400 15px/1.7 var(--font-ui);
}

.lg-toc {
  border: 1px solid var(--border-default);
  border-radius: 12px;
}
.lg-toc summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 48px;
  padding: 0 14px;
  font: 700 14px/1 var(--font-ui);
  list-style: none;
  cursor: pointer;
  touch-action: manipulation;
  user-select: none;
  -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent;
}
.lg-toc summary::-webkit-details-marker { display: none; }
.lg-toc summary::after { content: '+'; color: var(--poliland-green); font-size: 20px; }
.lg-toc[open] summary::after { content: '\2212'; }
.lg-toc ol {
  margin: 0;
  padding: 4px 6px 6px;
  border-top: 1px solid var(--border-default);
  list-style: none;
}
.lg-toc button {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 44px;
  padding: 4px 8px;
  border: 0;
  border-radius: 8px;
  background: none;
  color: var(--poliland-green);
  font: 600 14px/1.4 var(--font-ui);
  text-align: left;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}
.lg-toc button span { flex: none; min-width: 20px; font-variant-numeric: tabular-nums; }
.lg-toc summary:active,
.lg-toc button:active { background: var(--surface-muted); }

.lg-section {
  margin-top: 24px;
  padding-top: 20px;
  border-top: 1px solid var(--border-default);
}

.lg-section h2 {
  display: flex;
  gap: 8px;
  margin: 0 0 12px;
  scroll-margin-top: 16px;
  font: 650 18px/1.35 var(--font-display);
}
.lg-section h2:focus { outline: none; }
.lg-section h2:focus-visible { outline: 3px solid var(--poliland-green); outline-offset: 4px; }
.lg-num { flex: none; white-space: nowrap; color: var(--poliland-green); }

.lg-section p,
.lg-section li {
  margin: 0 0 10px;
  color: var(--text-secondary);
  font: 400 15px/1.7 var(--font-ui);
}

.lg-section ul { margin: 0; padding-left: 20px; list-style: disc; }
.lg-section li::marker { color: var(--poliland-green); }
.lg-section strong { color: var(--text-primary); font-weight: 700; }
.lg-section ul + .lg-note { margin-top: 4px; }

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
