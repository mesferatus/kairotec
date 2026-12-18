/*
 * Filtros da busca (Ctrl+K). Escreva junto com o texto:
 *   tipo:tarefa | evento | pagina | acao      @projeto        #etiqueta
 *   status:aberta | fazendo | revisao | feita  prio:alta | media | baixa
 *   prazo:hoje | semana | atrasada | sem
 * Ex.: "@bi prazo:semana relatório" → tarefas do projeto BI com prazo nesta semana que falam de relatório.
 */
import type { Task, Project } from './types'
import { iso, addDays } from './date'

export const fold = (x: string) => x.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export interface Filtros { texto: string; tipo?: 'tarefa' | 'evento' | 'pagina' | 'acao'; projeto?: string; tag?: string; status?: Task['status'] | 'aberta'; prio?: Task['priority']; prazo?: 'hoje' | 'semana' | 'atrasada' | 'sem' }

const TIPOS: Record<string, Filtros['tipo']> = { tarefa: 'tarefa', tarefas: 'tarefa', evento: 'evento', eventos: 'evento', pagina: 'pagina', paginas: 'pagina', nota: 'pagina', notas: 'pagina', acao: 'acao', acoes: 'acao' }
const STATUS: Record<string, Filtros['status']> = { aberta: 'aberta', abertas: 'aberta', fazer: 'todo', backlog: 'backlog', afazer: 'todo', fazendo: 'doing', revisao: 'review', feita: 'done', feitas: 'done', concluida: 'done', concluidas: 'done' }

/** Separa os filtros do texto livre. */
export function lerFiltros(q: string): Filtros {
  const f: Filtros = { texto: '' }, resto: string[] = []
  for (const tok of q.trim().split(/\s+/).filter(Boolean)) {
    const t = fold(tok), m = t.match(/^(tipo|status|prio|prazo):(.+)$/)
    if (m) {
      const [, k, v] = m
      if (k === 'tipo' && TIPOS[v]) { f.tipo = TIPOS[v]; continue }
      if (k === 'status' && STATUS[v]) { f.status = STATUS[v]; continue }
      if (k === 'prio' && ['alta', 'media', 'baixa'].includes(v)) { f.prio = v as Filtros['prio']; continue }
      if (k === 'prazo' && ['hoje', 'semana', 'atrasada', 'sem'].includes(v)) { f.prazo = v as Filtros['prazo']; continue }
    }
    if (t.length > 1 && t[0] === '@') { f.projeto = t.slice(1); continue }
    if (t.length > 1 && t[0] === '#') { f.tag = t.slice(1); continue }
    resto.push(tok)
  }
  f.texto = resto.join(' ')
  return f
}

export const temFiltro = (f: Filtros) => !!(f.tipo || f.projeto || f.tag || f.status || f.prio || f.prazo)
/** Filtros que só valem para tarefas (projeto, status, prioridade, prazo, etiqueta). */
export const soTarefas = (f: Filtros) => !!(f.status || f.prio || f.prazo)

/** A tarefa passa nos filtros? */
export function tarefaPassa(t: Task, f: Filtros, projetos: Project[], hoje = new Date()): boolean {
  if (f.projeto) { const p = projetos.find(x => x.id === t.projectId); if (!p || !fold(p.name).includes(f.projeto)) return false }
  if (f.tag && !t.tags.some(x => fold(x).includes(f.tag!))) return false
  if (f.status === 'aberta' ? t.status === 'done' : f.status && t.status !== f.status) return false
  if (f.prio && t.priority !== f.prio) return false
  if (f.prazo) {
    const h = iso(hoje), fim = iso(addDays(hoje, 6))
    if (f.prazo === 'sem' && t.due) return false
    if (f.prazo === 'hoje' && t.due !== h) return false
    if (f.prazo === 'semana' && (!t.due || t.due < h || t.due > fim)) return false
    if (f.prazo === 'atrasada' && (!t.due || t.due >= h || t.status === 'done')) return false
  }
  return true
}
