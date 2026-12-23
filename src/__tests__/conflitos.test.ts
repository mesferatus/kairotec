import { describe, it, expect } from 'vitest'
import { conflitos } from '../lib/cloudsync'
import type { Data } from '../lib/types'

const base = { projects: [], tasks: [], events: [], notes: [], gastos: [], metas: [], settings: {}, updatedAt: '' } as unknown as Data
const t = (id: string, title: string, extra = {}) => ({ id, title, status: 'todo', priority: 'media', ...extra })

describe('conflitos da sincronização', () => {
  it('conta só itens que mudaram nos dois lados', () => {
    const l = { ...base, tasks: [t('1', 'Relatório'), t('2', 'Igual'), t('3', 'Só aqui')] } as unknown as Data
    const r = { ...base, tasks: [t('1', 'Relatório v2'), t('2', 'Igual', { editadoEm: 'x' })] } as unknown as Data
    const c = conflitos(l, r)
    expect({ n: c.n, nomes: c.nomes }).toEqual({ n: 1, nomes: ['Relatório'] })
    expect(c.itens[0]).toMatchObject({ col: 'tasks', id: '1', ficou: 'deste' })
  })
})
