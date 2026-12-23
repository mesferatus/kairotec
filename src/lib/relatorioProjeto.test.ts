import { describe, it, expect } from 'vitest'
import { relatorioProjeto } from './printreport'
import type { Data } from './types'

describe('relatório do projeto', () => {
  it('mostra andamento, fases, atrasadas e quem estamos esperando', () => {
    const p = { id: 'p', name: 'BI', color: '#f00', fases: [{ id: 'f1', nome: 'Execução' }] }
    const t = (id: string, extra: object) => ({ id, title: 'T' + id, projectId: 'p', status: 'todo', priority: 'media', tags: [], createdAt: '', ...extra })
    const d = { projects: [p], tasks: [t('1', { status: 'done', fase: 'f1', doneAt: '2026-12-20T10:00:00Z' }), t('2', { fase: 'f1', due: '2026-12-01', esperando: { quem: 'Ana', desde: '2026-11-30' } })] } as unknown as Data
    const md = relatorioProjeto(d, p as Data['projects'][number], new Date(2026, 11, 23))
    expect(md).toContain('50%'); expect(md).toContain('| Execução | 1/2 | 50% |'); expect(md).toContain('## Atrasadas'); expect(md).toContain('esperando Ana')
  })
})
