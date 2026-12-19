import { describe, it, expect } from 'vitest'
import { combo, atalhoDe, mostrar, quemUsa } from './atalhos'

const ev = (key: string, m: Partial<{ ctrlKey: boolean; shiftKey: boolean; altKey: boolean; metaKey: boolean }> = {}) => ({ key, ctrlKey: false, shiftKey: false, altKey: false, metaKey: false, ...m })
describe('atalhos', () => {
  it('lê combinações', () => {
    expect(combo(ev('K', { ctrlKey: true }))).toBe('ctrl+k')
    expect(combo(ev('H', { ctrlKey: true, shiftKey: true }))).toBe('ctrl+shift+h')
    expect(combo(ev('?', { shiftKey: true }))).toBe('?')
    expect(combo(ev('n'))).toBe('n')
    expect(combo(ev('Shift', { shiftKey: true }))).toBe('')
  })
  it('usa o seu ou o padrão', () => { expect(atalhoDe({ busca: 'ctrl+j' }, 'busca')).toBe('ctrl+j'); expect(atalhoDe(undefined, 'menu')).toBe('ctrl+b') })
  it('mostra bonito e acha conflito', () => { expect(mostrar('ctrl+shift+h')).toBe('Ctrl+Shift+H'); expect(quemUsa(undefined, 'n')?.id).toBe('novaTarefa') })
})
