import { PRIORITY_LABEL, STATUS_LABEL, type Data, type Priority, type Status, type Task, type CalEvent, type Note } from './types'
import { iso, fmt } from './date'

/*
 * Ações que a Kai propõe. Nada muda sozinho: você confere e aprova.
 */

export type Action =
  | { tipo: 'criar_tarefa'; titulo: string; prazo?: string; projeto?: string; prioridade?: Priority; horas?: number; resp?: string }
  | { tipo: 'mover_prazo'; id: string; prazo: string }
  | { tipo: 'concluir'; id: string }
  | { tipo: 'subtarefas'; id: string; itens: string[] }
  | { tipo: 'criar_evento'; titulo: string; data: string; inicio: string; fim: string }
  | { tipo: 'criar_nota'; titulo: string; conteudo: string }
  | { tipo: 'registrar_feito'; titulo: string; projeto?: string }
  | { tipo: 'lembrete'; texto: string; at: string; lugar?: string; lugarNome?: string }
  | { tipo: 'gasto'; valor: number; desc: string; cat: string; data: string }
  | { tipo: 'criar_meta'; titulo: string; prazo?: string; alvo?: number }
  | { tipo: 'apagar_tarefa'; id: string }
  | { tipo: 'apagar_evento'; id: string; data?: string }
  | { tipo: 'mover_evento'; id: string; data: string; inicio: string; fim: string }
  /** muda o que vier preenchido: nome, prioridade, situação, projeto, horas ou responsável */
  | { tipo: 'mudar_tarefa'; id: string; titulo?: string; prioridade?: Priority; status?: Exclude<Status, 'done'>; projeto?: string; horas?: number; resp?: string }

const findTask = (d: Data, id: string) => d.tasks.find(t => t.id === id || t.id.startsWith(id))

/** Frase curta para a usuária conferir cada ação antes de aplicar. */
export function describe(d: Data, a: Action): string {
  const t = 'id' in a ? findTask(d, a.id) : undefined
  switch (a.tipo) {
    case 'criar_tarefa': return `Nova tarefa “${a.titulo}”${a.resp ? ` · 👤 ${a.resp}` : ''}${a.prazo ? ` · prazo ${fmt(a.prazo)}` : ''}${a.projeto ? ` · ${a.projeto}` : ''}${a.horas ? ` · ${a.horas}h` : ''}`
    case 'mover_prazo': return `Mudar prazo de “${t?.title ?? a.id}” para ${fmt(a.prazo)}`
    case 'concluir': return `Concluir “${t?.title ?? a.id}”`
    case 'subtarefas': return `Checklist em “${t?.title ?? a.id}”: ${a.itens.join(' · ')}`
    case 'criar_evento': return `Bloco “${a.titulo}” · ${fmt(a.data)} ${a.inicio}–${a.fim}`
    case 'criar_nota': return `Nova nota “${a.titulo}”`
    case 'registrar_feito': return `Registrar como feito: “${a.titulo}”`
    case 'gasto': return `💸 Gasto de ${a.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} · ${a.desc} (${a.cat})`
    case 'criar_meta': return `🎯 Nova meta “${a.titulo}”${a.alvo ? ` · ${a.alvo}x` : ''}${a.prazo ? ` · até ${fmt(a.prazo)}` : ''}`
    case 'apagar_tarefa': return `🗑 Apagar a tarefa “${t?.title ?? a.id}”`
    case 'apagar_evento': { const e = d.events.find(x => x.id === a.id); return e?.repeat && a.data ? `🗑 Tirar “${e.title}” só de ${fmt(a.data)}` : `🗑 Tirar “${e?.title ?? 'evento'}” da agenda` }
    case 'mover_evento': { const e = d.events.find(x => x.id === a.id); return `🕘 Passar “${e?.title ?? 'evento'}” para ${fmt(a.data)} ${a.inicio}–${a.fim}` }
    case 'mudar_tarefa': return `Mudar “${t?.title ?? a.id}”: ${[a.titulo && `nome “${a.titulo}”`, a.prioridade && `prioridade ${PRIORITY_LABEL[a.prioridade].toLowerCase()}`, a.status && STATUS_LABEL[a.status].toLowerCase(), a.projeto && `projeto ${a.projeto}`, a.horas && `${a.horas}h`, a.resp && `com ${a.resp}`].filter(Boolean).join(' · ')}`
    case 'lembrete': if (a.lugar) return `📍 Lembrar “${a.texto}” ao chegar em ${a.lugarNome ?? 'um lugar salvo'}`
      return `🔔 Lembrar “${a.texto}” — ${new Date(a.at).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}`
  }
}

/** Aplica ações aprovadas e devolve os dados novos (função pura — fácil de testar e de desfazer). */
export function applyActions(d: Data, acoes: Action[]): Data {
  const now = new Date().toISOString(), id = () => 'ai' + Math.random().toString(36).slice(2, 9)
  let tasks: Task[] = [...d.tasks]
  const events: CalEvent[] = [...d.events], notes: Note[] = [...d.notes], lembretes = [...(d.lembretes ?? [])], gastos = [...(d.gastos ?? [])], metas = [...(d.metas ?? [])], apagados = [...(d.apagados ?? [])]
  let lixeira = d.lixeira ?? []
  const jogarFora = (kind: 'task' | 'event', item?: Task | CalEvent) => { if (item) lixeira = [{ kind, item, at: now }, ...lixeira].slice(0, 300) }
  for (const a of acoes) {
    if (a.tipo === 'criar_tarefa') {
      const projectId = d.projects.find(p => a.projeto && p.name.toLowerCase().includes(a.projeto.toLowerCase()))?.id
      tasks.push({ id: id(), title: a.titulo.trim(), status: 'todo', priority: a.prioridade ?? 'media', due: a.prazo, start: iso(new Date()), estimate: a.horas, projectId, tags: ['assistente'], createdAt: now, ...(a.resp ? { resp: a.resp } : {}) })
    } else if (a.tipo === 'criar_evento') events.push({ id: id(), title: a.titulo, date: a.data, start: a.inicio, end: a.fim })
    else if (a.tipo === 'lembrete') lembretes.push({ id: id(), texto: a.texto, at: a.at, ...(a.lugar ? { lugar: a.lugar } : {}) })
    else if (a.tipo === 'gasto') gastos.push({ id: id(), valor: a.valor, desc: a.desc, cat: a.cat, date: a.data })
    else if (a.tipo === 'criar_meta') metas.push({ id: id(), title: a.titulo, icon: '🎯', due: a.prazo, alvo: a.alvo, feito: 0, createdAt: now })
    else if (a.tipo === 'registrar_feito') { const projectId = d.projects.find(p => a.projeto && p.name.toLowerCase().includes(a.projeto.toLowerCase()))?.id; tasks.push({ id: id(), title: a.titulo.trim(), status: 'done', priority: 'media', start: iso(new Date()), due: iso(new Date()), doneAt: iso(new Date()), projectId, tags: ['ideias'], createdAt: now }) }
    else if (a.tipo === 'apagar_tarefa') { jogarFora('task', tasks.find(x => x.id === a.id)); tasks = tasks.filter(x => x.id !== a.id); apagados.unshift({ id: a.id, at: now }) }
    else if (a.tipo === 'apagar_evento') { const i = events.findIndex(x => x.id === a.id); if (i >= 0) { const e = events[i]; if (e.repeat && a.data) events[i] = { ...e, excecoes: [...(e.excecoes ?? []), a.data] }; else { jogarFora('event', e); events.splice(i, 1); apagados.unshift({ id: a.id, at: now }) } } }
    else if (a.tipo === 'mover_evento') { const i = events.findIndex(x => x.id === a.id); if (i >= 0) events[i] = { ...events[i], date: events[i].repeat ? events[i].date : a.data, start: a.inicio, end: a.fim } }
    else if (a.tipo === 'mudar_tarefa') {
      const projectId = a.projeto ? d.projects.find(p => p.name.toLowerCase().includes(a.projeto!.toLowerCase()))?.id : undefined
      tasks = tasks.map(x => x.id !== a.id ? x : { ...x, ...(a.titulo ? { title: a.titulo.trim() } : {}), ...(a.prioridade ? { priority: a.prioridade } : {}), ...(a.status ? { status: a.status, doneAt: undefined } : {}), ...(projectId ? { projectId } : {}), ...(a.horas ? { estimate: a.horas } : {}), ...(a.resp ? { resp: a.resp } : {}) })
    }
    else if (a.tipo === 'criar_nota') notes.push({ id: id(), title: a.titulo, body: a.conteudo, folder: 'Assistente', tags: ['assistente'], icon: '✨', updatedAt: now })
    else {
      const t = findTask({ ...d, tasks }, a.id); if (!t) continue
      const upd: Task = a.tipo === 'mover_prazo' ? { ...t, due: a.prazo }
        : a.tipo === 'concluir' ? { ...t, status: 'done', doneAt: iso(new Date()) }
          : { ...t, checklist: [...(t.checklist ?? []), ...a.itens.map(x => ({ id: id(), text: x, done: false }))] }
      tasks = tasks.map(x => x.id === t.id ? upd : x)
    }
  }
  return { ...d, tasks, events, notes, lembretes, gastos, metas, apagados: apagados.slice(0, 2000), ...(lixeira.length ? { lixeira } : {}), updatedAt: now }
}

/** Ata de reunião: descobre com quem ficou cada tarefa ("@Ana", "Ana: enviar…", "enviar… (Ana)", "Ana vai enviar…"). */
export function donoDaTarefa(titulo: string): { titulo: string; resp?: string } {
  let m = titulo.match(/\s*@([\p{L}][\p{L}.-]*)/u); if (m) return { titulo: titulo.replace(m[0], '').trim(), resp: m[1] }
  m = titulo.match(/^(\p{Lu}[\p{L}]+)\s*(?::|-|–|fica com|ficou com)\s+(.+)$/u); if (m) return { titulo: m[2].trim(), resp: m[1] }
  m = titulo.match(/^(.+?)\s*\((\p{Lu}[\p{L}]+)\)\s*$/u); if (m) return { titulo: m[1].trim(), resp: m[2] }
  m = titulo.match(/^(\p{Lu}[\p{L}]+)\s+(?:vai|deve|precisa)\s+(.+)$/u); if (m) return { titulo: m[2].trim().replace(/^\p{Ll}/u, c => c.toUpperCase()), resp: m[1] }
  return { titulo }
}
