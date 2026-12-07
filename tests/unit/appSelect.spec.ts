// @vitest-environment jsdom
import { mount } from '@vue/test-utils';
import { defineComponent, ref } from 'vue';
import { describe, expect, it } from 'vitest';
import AppSelect from '@/components/ui/AppSelect.vue';

describe('AppSelect', () => {
  it('memilih dari lembar sendiri tanpa mengubah tipe nilai', async () => {
    const changes: string[] = [];
    const Host = defineComponent({
      components: { AppSelect },
      setup: () => ({ value: ref<number | null>(null), changes }),
      template: `<AppSelect v-model="value" aria-label="Blok" @change="changes.push($event.target.value)">
        <option :value="null" disabled>Pilih blok</option>
        <option v-for="n in [1, 2]" :key="n" :value="n">Blok {{ n }}</option>
      </AppSelect>`,
    });
    const wrapper = mount(Host, { attachTo: document.body });

    await wrapper.find('.app-select__hit').trigger('click');
    const rows = wrapper.findAll('[role="option"]');
    expect(rows.map((row) => row.text())).toEqual(['Pilih blok', 'Blok 1', 'Blok 2']);
    await rows[2].trigger('click');

    expect(wrapper.vm.value).toBe(2);
    expect(changes).toEqual(['2']);
    expect(wrapper.find('dialog').exists()).toBe(false);
    wrapper.unmount();
  });
});
