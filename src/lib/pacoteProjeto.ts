/** Exportar um projeto sozinho (com tarefas e eventos) num arquivo, e importar de volta com ids novos. */
import type { Data, Project, Task, CalEvent } from './types'

export interface PacoteProjeto { kairotecProjeto: 1; em: string; projeto: Project; tarefas: Task[]; eventos: CalEvent[] }

export function exportarPacote(d: Data, p: Project): PacoteProjeto {
  const { shareId: _s, ...proj } = p; void _s
  return { kairotecProjeto: 1, em: new Date().toISOString(), projeto: proj, tarefas: d.tasks.filter(t => t.projectId === p.id).map(t => ({ ...t, shareId: undefined, anexos: undefined })), eventos: d.events.filter(e => e.projectId === p.id) }
}

export function importarPacote(d: Data, texto: string, novoId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)): { data: Data; nome: string; n: number } {
  const pk = JSON.parse(texto) as PacoteProjeto
  if (pk?.kairotecProjeto !== 1 || !pk.projeto?.name) throw new Error('Esse arquivo não é um projeto do Kairotec')
  const pid = novoId(), mapa = new Map<string, string>(pk.tarefas.map(t => [t.id, novoId()]))
  const nome = d.projects.some(p => p.name === pk.projeto.name) ? `${pk.projeto.name} (importado)` : pk.projeto.name
  const agora = new Date().toISOString()
  const tasks = pk.tarefas.map(t => ({ ...t, id: mapa.get(t.id)!, projectId: pid, paiId: t.paiId ? mapa.get(t.paiId) : undefined, dependeDe: t.dependeDe?.map(x => mapa.get(x)).filter((x): x is string => !!x), editadoEm: agora }))
  const events = pk.eventos.map(e => ({ ...e, id: novoId(), projectId: pid, editadoEm: agora }))
  return { data: { ...d, projects: [...d.projects, { ...pk.projeto, id: pid, name: nome, editadoEm: agora }], tasks: [...d.tasks, ...tasks as Task[]], events: [...d.events, ...events] }, nome, n: tasks.length }
}
