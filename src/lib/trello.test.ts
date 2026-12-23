import { describe, it, expect } from 'vitest'
import { ehTrello, trelloParaLinhas } from './trello'

describe('trello', () => {
  it('converte cartões em linhas', () => {
    const j = { name: 'Logística', lists: [{ id: 'a', name: 'Fazendo' }, { id: 'b', name: 'Feito' }], cards: [
      { name: 'Relatório', idList: 'a', due: '2026-12-30T12:00:00.000Z', labels: [{ name: 'Urgente' }] },
      { name: 'Arquivado', idList: 'b', closed: true }] }
    expect(ehTrello(j)).toBe(true)
    const l = trelloParaLinhas(j)
    expect(l).toHaveLength(2)
    expect(l[1].slice(0, 5)).toEqual(['Relatório', '2026-12-30', 'Logística', 'Fazendo', 'alta'])
  })
})
