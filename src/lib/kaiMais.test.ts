import { describe, expect, it } from 'vitest'
import { kai } from './kai'
import { formulaExcel, perguntaNumeros } from './kaiMais'
import type { Data } from './types'

const d = { tasks: [
  { id: 'a', title: 'A', status: 'done', doneAt: '2026-11-10', due: '2026-11-12', priority: 'media', tags: [], createdAt: '2026-11-01' },
  { id: 'b', title: 'B', status: 'done', doneAt: '2026-11-20', due: '2026-11-15', priority: 'media', tags: [], createdAt: '2026-11-01' },
  { id: 'c', title: 'Relatório', status: 'todo', due: '2026-12-21', estimate: 1, priority: 'alta', tags: [], createdAt: '2026-11-01' },
], events: [], notes: [], projects: [], settings: { weekStart: 1 } } as unknown as Data
const agora = new Date(2026, 11, 21, 9, 0)

describe('kai extras', () => {
  it('entende as frases novas', () => {
    expect(kai(d, 'planeja meu dia', [], agora).intent).toBe('planejar_dia')
    expect(kai(d, 'quanto entreguei no prazo em novembro?', [], agora).intent).toBe('numeros')
    expect(kai(d, 'fórmula de procv', [], agora).intent).toBe('formula')
    expect(kai(d, 'fala como foi meu dia', [], agora).intent).toBe('fim_dia')
  })
  it('planeja blocos de foco hoje', () => {
    const r = kai(d, 'planeja meu dia', [], agora)
    expect(r.acoes[0]).toMatchObject({ tipo: 'criar_evento', data: '2026-12-21', inicio: '09:00', fim: '10:00' })
  })
  it('números com gráfico', () => {
    const r = perguntaNumeros(d, 'quanto entreguei no prazo em novembro', agora)
    expect(r.texto).toContain('50%')
    expect(r.grafico.barras).toHaveLength(6)
    expect(r.grafico.barras[5]).toMatchObject({ l: 'Nov', v: 50, destaque: true })
  })
  it('explica fórmula colada', () => {
    expect(formulaExcel('=SEERRO(PROCV(A2;B:C;2;0);"-")', '')).toContain('**PROCV**')
  })
})
