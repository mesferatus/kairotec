/** Saúde dos dados: acha e conserta itens quebrados, e libera espaço apagando o que é antigo demais. */
import type { Data } from './types'
import { STATUS_LABEL } from './types'

export function verificarSaude(d: Data): { data: Data; problemas: string[] } {
  const p: string[] = [], conta = (msg: string, n: number) => { if (n) p.push(`${n} ${msg}`) }
  const unicos = <T extends { id: string }>(l: T[] | undefined, nome: string) => { const vistos = new Set<string>(); let dup = 0, sem = 0
    const r = (l ?? []).filter(x => { if (!x || typeof x !== 'object' || !x.id) { sem++; return false } if (vistos.has(x.id)) { dup++; return false } vistos.add(x.id); return true })
    conta(`${nome} repetido(s) removido(s)`, dup); conta(`${nome} sem identificação removido(s)`, sem); return r }
  const projects = unicos(d.projects, 'projeto'), pids = new Set(projects.map(x => x.id))
  let semTit = 0, projOrf = 0, stat = 0, paiOrf = 0
  const tids = new Set((d.tasks ?? []).map(t => t?.id))
  const tasks = unicos(d.tasks, 'tarefa').map(t => {
    let x = t
    if (typeof x.title !== 'string' || !x.title.trim()) { semTit++; x = { ...x, title: 'Tarefa sem nome' } }
    if (x.projectId && !pids.has(x.projectId)) { projOrf++; x = { ...x, projectId: undefined } }
    if (!(x.status in STATUS_LABEL)) { stat++; x = { ...x, status: 'todo' } }
    if (x.paiId && !tids.has(x.paiId)) { paiOrf++; x = { ...x, paiId: undefined } }
    return x
  })
  conta('tarefa(s) sem nome receberam um nome', semTit); conta('tarefa(s) apontavam para projeto apagado', projOrf); conta('tarefa(s) com situação inválida', stat); conta('subtarefa(s) sem tarefa-mãe', paiOrf)
  let horas = 0
  const events = unicos(d.events, 'evento').map(e => { if (e.end && e.start && e.end <= e.start && !e.ateDia) { horas++; const [h, m] = e.start.split(':').map(Number); return { ...e, end: `${String(Math.min(23, h + 1)).padStart(2, '0')}:${String(m || 0).padStart(2, '0')}` } } return e })
  conta('evento(s) terminavam antes de começar', horas)
  const nids = new Set((d.notes ?? []).map(n => n?.id)), pastas = new Set((d.settings.pastasNotas ?? []).map(x => x.id))
  let notaOrf = 0, pastaOrf = 0
  const notes = unicos(d.notes, 'página').map(n => { let x = n
    if (x.parentId && (!nids.has(x.parentId) || x.parentId === x.id)) { notaOrf++; x = { ...x, parentId: undefined } }
    if (x.pasta && !pastas.has(x.pasta)) { pastaOrf++; x = { ...x, pasta: undefined } }
    if (typeof x.body !== 'string') x = { ...x, body: '' }
    return x })
  conta('página(s) presas a uma página que não existe', notaOrf); conta('página(s) em pasta apagada', pastaOrf)
  return { data: { ...d, projects, tasks, events, notes }, problemas: p }
}

export function liberarEspaco(d: Data, agora = new Date()): { data: Data; removidos: number; kb: number } {
  const limite = agora.getTime() - 30 * 864e5, antes = JSON.stringify(d).length
  const lixeira = (d.lixeira ?? []).filter(x => Date.parse(x.at) >= limite)
  const notes = d.notes.filter(n => !(n.trashed && Date.parse(n.updatedAt) < limite)).map(n => n.versions && n.versions.length > 10 ? { ...n, versions: n.versions.slice(0, 10) } : n)
  const removidos = (d.lixeira?.length ?? 0) - lixeira.length + d.notes.length - notes.length
  const data = { ...d, lixeira, notes }
  return { data, removidos, kb: Math.max(0, Math.round((antes - JSON.stringify(data).length) / 1024)) }
}
