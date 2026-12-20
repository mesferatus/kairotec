import { describe, expect, it } from 'vitest'
import { tarefaParecida, corEtiqueta } from './tarefasExtra'
import type { Task } from './types'

const t = (id: string, title: string, status: Task['status'] = 'todo') => ({ id, title, status, priority: 'media', tags: [] } as unknown as Task)

describe('tarefaParecida', () => {
  it('acha a mesma tarefa com acento e caixa diferentes', () => {
    expect(tarefaParecida('enviar relatorio de estoque', [t('1', 'Enviar relatório do estoque')])?.id).toBe('1')
  })
  it('ignora tarefas feitas e títulos diferentes', () => {
    expect(tarefaParecida('Enviar relatório', [t('1', 'Enviar relatório', 'done'), t('2', 'Ligar para o fornecedor')])).toBeUndefined()
  })
  it('não avisa com título curto demais', () => {
    expect(tarefaParecida('ok', [t('1', 'ok')])).toBeUndefined()
  })
})

describe('corEtiqueta', () => {
  it('é estável e respeita a cor escolhida', () => {
    expect(corEtiqueta('bi')).toBe(corEtiqueta('bi'))
    expect(corEtiqueta('bi', { bi: '#ff0000' })).toBe('#ff0000')
  })
})
