// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { defineComponent, ref } from 'vue'
import { vChoiceGroup } from '@/directives/choiceGroup'

const make = (directive: string) => mount(defineComponent({
  directives: { choiceGroup: vChoiceGroup },
  setup: () => ({ value: ref('b') }),
  template: `<div ${directive} role="radiogroup">
    <button v-for="v in ['a', 'b', 'c']" :key="v" type="button" role="radio" :aria-checked="value === v" @click="value = v">{{ v }}</button>
  </div>`,
}), { attachTo: document.body })

const state = (w: ReturnType<typeof make>) =>
  w.findAll('button').map(b => `${b.attributes('aria-checked')}:${b.attributes('tabindex')}`)

describe('v-choice-group', () => {
  it('panah memilih dan berputar, hanya pilihan aktif yang kena Tab', async () => {
    const w = make('v-choice-group')
    expect(state(w)).toEqual(['false:-1', 'true:0', 'false:-1'])
    await w.findAll('button')[1].trigger('keydown', { key: 'ArrowRight' })
    await w.findAll('button')[2].trigger('keydown', { key: 'ArrowDown' })
    expect(state(w)).toEqual(['true:0', 'false:-1', 'false:-1'])
    w.unmount()
  })

  it('.manual hanya memindah fokus', async () => {
    const w = make('v-choice-group.manual')
    await w.findAll('button')[1].trigger('keydown', { key: 'End' })
    expect(document.activeElement).toBe(w.findAll('button')[2].element)
    expect(w.findAll('button')[1].attributes('aria-checked')).toBe('true')
    w.unmount()
  })
})
