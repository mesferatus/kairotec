import { describe, it, expect } from 'vitest'
import { tsvParaTabela } from '../lib/tabelaColada'
import { rascunhoPerdido } from '../lib/rascunho'
import { explicaRitmo, explicaProjetos, explicaDias } from '../lib/explicaGrafico'
import { insights } from '../lib/insights'
import type { Data } from '../lib/types'

describe('Lote H', () => {
  it('colar do Excel vira tabela', () => {
    expect(tsvParaTabela('SKU\tQtd\nA1\t10\nB<2>\t5\n')).toBe('<table><tr><td>SKU</td><td>Qtd</td></tr><tr><td>A1</td><td>10</td></tr><tr><td>B&lt;2&gt;</td><td>5</td></tr></table>')
    expect(tsvParaTabela('só uma linha\tcom tab')).toBeNull(); expect(tsvParaTabela('texto\ncomum')).toBeNull()
  })
  it('rascunho só volta se for mais novo e diferente', () => {
    const nota = { body: 'abc', updatedAt: '2026-12-23T10:00:00.000Z' }
    expect(rascunhoPerdido({ id: 'n', body: 'abc def', at: '2026-12-23T10:00:05.000Z' }, nota)).toBe(true)
    expect(rascunhoPerdido({ id: 'n', body: 'abc', at: '2026-12-23T10:00:05.000Z' }, nota)).toBe(false)
    expect(rascunhoPerdido({ id: 'n', body: 'velho', at: '2026-12-23T09:00:00.000Z' }, nota)).toBe(false)
  })
  it('Kai explica os gráficos', () => {
    const d = { tasks: [
      { id: 'a', title: 'A', status: 'done', priority: 'media', tags: [], createdAt: '2026-12-01T00:00:00Z', doneAt: '2026-12-22', due: '2026-12-21', projectId: 'p' },
      { id: 'b', title: 'B', status: 'done', priority: 'media', tags: [], createdAt: '2026-12-01T00:00:00Z', doneAt: '2026-12-22', due: '2026-12-25', projectId: 'p' }],
      events: [], notes: [], projects: [{ id: 'p', name: 'Inbound', color: '#000' }], settings: { weekStart: 1 } } as unknown as Data
    const r = insights(d, 30, new Date('2026-12-23T12:00:00'))
    expect(explicaRitmo(r)).toMatch(/^Esta semana você entregou 2/); expect(explicaRitmo(r)).toContain('1 saíram com atraso')
    expect(explicaProjetos(r)).toContain('Inbound'); expect(explicaDias(r)).toMatch(/^Você entrega mais na/)
  })
})
