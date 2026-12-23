import { describe, expect, it } from 'vitest'
import { mudancas } from './historico'
import type { Task } from './types'

const base = { id: '1', title: 'Relatório', status: 'todo', priority: 'media', tags: [], createdAt: '2026-12-01' } as Task
describe('mudancas', () => {
  it('nova tarefa', () => expect(mudancas(undefined, base, () => '')).toEqual(['criou a tarefa']))
  it('status, prazo e projeto', () => {
    const r = mudancas(base, { ...base, status: 'doing', due: '2026-12-24', projectId: 'p' }, () => 'BI')
    expect(r).toEqual(['moveu para Em andamento', 'prazo 24/12', 'projeto BI'])
  })
  it('sem mudança relevante', () => expect(mudancas(base, { ...base, notes: 'x' }, () => '')).toEqual([]))
})
