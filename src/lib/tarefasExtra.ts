/** Tarefas: "minhas 3 do dia", campos personalizados e filtros salvos. */
import type { Task } from './types'

export const LIMITE_DIA = 3
/** As prioridades marcadas para hoje (no máximo 3, abertas). */
export const minhas3 = (tasks: Task[], hoje: string) => tasks.filter(t => t.estrelaDia === hoje && t.status !== 'done').slice(0, LIMITE_DIA)
/** Pode marcar mais uma como prioridade de hoje? */
export const cabeMaisUma = (tasks: Task[], hoje: string, id?: string) => tasks.filter(t => t.estrelaDia === hoje && t.status !== 'done' && t.id !== id).length < LIMITE_DIA
/** Ordem nas listas: fixadas, depois as de hoje, depois o prazo. */
export const pesoTopo = (t: Task, hoje: string) => (t.estrela ? 2 : 0) + (t.estrelaDia === hoje ? 1 : 0)

export interface CampoTarefa { id: string; nome: string; tipo: 'texto' | 'numero' | 'data' }
export interface FiltroSalvo { nome: string; q: string; proj: string }

/** Texto de busca de uma tarefa: título, responsável, área, tags e campos extras. */
export function textoBusca(t: Task): string {
  return [t.title, t.resp, t.area, ...(t.tags ?? []), ...Object.values(t.campos ?? {}), ...(t.anexos ?? []).map(a => `${a.nome} ${a.texto ?? ''}`)].filter(Boolean).join(' ').toLowerCase()
}
/** Filtro: palavras soltas precisam aparecer todas (em qualquer campo). */
export const passaFiltro = (t: Task, q: string) => q.trim().toLowerCase().split(/\s+/).filter(Boolean).every(w => textoBusca(t).includes(w))
