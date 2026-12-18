import { describe, it, expect } from 'vitest'
import { estrelinhas, comprar, itemEmUso } from './loja'
import type { Data } from './types'

const base = (xp: number, feitas: number): Data => ({ tasks: Array.from({ length: feitas }, (_, i) => ({ id: 't' + i, status: 'done' })), settings: { kaiXp: xp } } as unknown as Data)

describe('loja da Kai', () => {
  it('conta estrelinhas por XP e tarefas', () => { expect(estrelinhas(base(10, 5))).toBe(20) })
  it('compra e já usa o item', () => {
    const d = base(10, 5), m = comprar(d, 'festa-coracoes')!
    expect(m.lojaGasto).toBe(20)
    const d2 = { ...d, settings: { ...d.settings, ...m } } as Data
    expect(estrelinhas(d2)).toBe(0)
    expect(itemEmUso(d2, 'festa')?.icone).toBe('💖')
    expect(comprar(d2, 'festa-coracoes')).toBeNull()
  })
  it('não compra sem estrelinhas', () => { expect(comprar(base(0, 0), 'pet-dino')).toBeNull() })
})
