import { describe, it, expect } from 'vitest'
import { parseQuick } from '../lib/parse'

describe('comando falado em sequência', () => {
  it('cria tarefa X, prazo sexta, projeto Y', () => {
    const p = parseQuick('cria tarefa relatório de fretes, prazo sexta, projeto BI, prioridade alta', [{ id: 'p1', name: 'BI', color: '#000' }], new Date(2026, 11, 21, 10))
    expect(p.kind).toBe('task'); expect(p.title).toBe('relatório de fretes'); expect(p.date).toBe('2026-12-25'); expect(p.projectId).toBe('p1'); expect(p.priority).toBe('alta')
  })
  it('título com vírgula normal continua igual', () => {
    expect(parseQuick('comprar pão, leite', []).title).toBe('comprar pão, leite')
  })
})
