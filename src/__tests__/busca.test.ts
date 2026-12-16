import { describe, it, expect } from 'vitest'
import { lerFiltros, tarefaPassa } from '../lib/busca'
import type { Task, Project } from '../lib/types'

const P: Project[] = [{ id: 'p1', name: 'BI Logística', color: '#000' }]
const t = (x: Partial<Task>): Task => ({ id: 'a', title: 'Relatório', status: 'todo', priority: 'media', tags: [], createdAt: '', ...x })
const hoje = new Date(2026, 11, 16)

describe('busca com filtros', () => {
  it('separa filtros do texto', () => {
    expect(lerFiltros('@bi prazo:semana relatório #otif')).toEqual({ texto: 'relatório', projeto: 'bi', prazo: 'semana', tag: 'otif' })
    expect(lerFiltros('tipo:Página status:feitas prio:alta')).toMatchObject({ tipo: 'pagina', status: 'done', prio: 'alta', texto: '' })
    expect(lerFiltros('custo:10 @')).toEqual({ texto: 'custo:10 @' })
  })
  it('filtra tarefas', () => {
    const f = lerFiltros('@logist prazo:semana')
    expect(tarefaPassa(t({ projectId: 'p1', due: '2026-12-18' }), f, P, hoje)).toBe(true)
    expect(tarefaPassa(t({ projectId: 'p1', due: '2026-12-30' }), f, P, hoje)).toBe(false)
    expect(tarefaPassa(t({ due: '2026-12-18' }), f, P, hoje)).toBe(false)
    expect(tarefaPassa(t({ due: '2026-12-10' }), lerFiltros('prazo:atrasada'), P, hoje)).toBe(true)
    expect(tarefaPassa(t({ due: '2026-12-10', status: 'done' }), lerFiltros('prazo:atrasada'), P, hoje)).toBe(false)
    expect(tarefaPassa(t({ status: 'doing' }), lerFiltros('status:aberta'), P, hoje)).toBe(true)
  })
})
