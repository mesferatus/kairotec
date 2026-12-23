import type { Task } from './types'
import { STATUS_LABEL, PRIORITY_LABEL } from './types'
import { fmt } from './date'

/** Frases curtas do que mudou entre duas versões da tarefa (para o histórico). */
export function mudancas(prev: Task | undefined, res: Task, projeto: (id?: string) => string): string[] {
  if (!prev) return ['criou a tarefa']
  const o: string[] = []
  if (prev.title !== res.title) o.push(`renomeou para “${res.title}”`)
  if (prev.status !== res.status) o.push(`moveu para ${STATUS_LABEL[res.status]}`)
  if (prev.due !== res.due) o.push(res.due ? `prazo ${prev.due ? fmt(prev.due) + ' → ' : ''}${fmt(res.due)}` : 'tirou o prazo')
  if (prev.priority !== res.priority) o.push(`prioridade ${PRIORITY_LABEL[res.priority].toLowerCase()}`)
  if (prev.projectId !== res.projectId) o.push(`projeto ${projeto(res.projectId)}`)
  if ((prev.resp ?? '') !== (res.resp ?? '')) o.push(res.resp ? `responsável ${res.resp}` : 'sem responsável')
  return o
}
