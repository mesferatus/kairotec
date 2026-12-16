import { describe, it, expect } from 'vitest'
import { applyTemplate, modeloDoProjeto } from '../lib/projetos'
import type { Data, Task } from '../lib/types'

const t = (title: string, due: string, x: Partial<Task> = {}): Task => ({ id: title, title, status: 'todo', priority: 'media', tags: [], createdAt: '', projectId: 'p', due, ...x })
const d = { version: 1, updatedAt: '', projects: [{ id: 'p', name: 'Inventário 2026', color: '#123456' }], events: [], notes: [], settings: {} as Data['settings'],
  tasks: [t('Contar', '2026-03-05', { estimate: 6, priority: 'alta' }), t('Planejar', '2026-03-02'), t('Outro projeto', '2026-01-01', { projectId: 'x' })] } as Data

describe('modelo a partir de um projeto seu', () => {
  it('guarda as tarefas com o dia relativo ao primeiro prazo e recria igual', () => {
    const m = modeloDoProjeto(d, d.projects[0], 'm1')
    expect(m.tasks).toEqual([{ title: 'Planejar', dia: 0, horas: undefined, prioridade: 'media' }, { title: 'Contar', dia: 3, horas: 6, prioridade: 'alta' }])
    let n = 0
    const novo = applyTemplate({ ...d, projects: [], tasks: [] }, m, '2026-06-01', () => `id${n++}`)
    expect(novo.tasks.map(x => [x.title, x.due])).toEqual([['Planejar', '2026-06-01'], ['Contar', '2026-06-04']])
  })
})
