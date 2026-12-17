/*
 * Rotinas: pequenos "agentes" locais e determinísticos que leem seus dados,
 * produzem um diagnóstico e oferecem uma ação. Nada sai da sua máquina.
 * Podem rodar sozinhas num horário (agenda em Ajustes → settings.rotinas).
 */
import { eventsOn } from './recur'
import { metrics } from './metrics'
import { addDays, iso, today, toMin, pad, fmt, startOfWeek, WD } from './date'
import type { Data, Task, CalEvent, Note, RotinaAgenda } from './types'

export type Result = { text: string; action?: { label: string; run: () => void } }
export type Routine = { id: string; icon: string; name: string; desc: string; run: (d: Data) => Result }
/** o que as rotinas precisam do app para aplicar uma ação */
export type RoutineApi = {
  upsertTask: (t: Partial<Task> & { id?: string }) => unknown
  upsertEvent: (e: Partial<CalEvent> & { id?: string }) => unknown
  upsertNote: (n: Partial<Note> & { id?: string }) => unknown
  toast: (m: string) => void
}

const nextWorkday = (d: Date) => { let x = addDays(d, 1); while (x.getDay() === 0 || x.getDay() === 6) x = addDays(x, 1); return x }

export function makeRoutines(store: RoutineApi): Routine[] {
  return [
    {
      id: 'prazos', icon: '⏱', name: 'Vigia de prazos', desc: 'Lista o que está atrasado e sugere novas datas realistas. Você aceita ou não.',
      run: d => {
        const m = metrics(d)
        if (!m.overdue && !m.atRisk.length) return { text: 'Tudo em dia. Nenhuma entrega atrasada ou em risco.' }
        let day = new Date()
        const plan = m.overdueList.map(t => { day = nextWorkday(day); return { t, to: iso(day) } })
        return {
          text: [`${m.overdue} atrasada(s), ${m.atRisk.length} em risco.`, '',
            ...plan.map(p => `• ${p.t.title} — ${fmt(p.t.due)} → ${fmt(p.to)}`),
            ...m.atRisk.map(t => `• (risco) ${t.title} — prazo ${fmt(t.due)}, ainda "${t.status === 'todo' ? 'a fazer' : 'em andamento'}"`)].join('\n'),
          action: plan.length ? { label: `Reagendar ${plan.length} atrasada(s)`, run: () => { plan.forEach(p => store.upsertTask({ id: p.t.id, due: p.to })); store.toast('Prazos reagendados') } } : undefined,
        }
      },
    },
    {
      id: 'blocos', icon: '▦', name: 'Planejador de foco', desc: 'Reserva horários de foco na agenda para as tarefas com horas estimadas, nos buracos livres dos próximos dias.',
      run: d => {
        const open = d.tasks.filter(t => t.status !== 'done' && t.estimate).sort((a, b) => (a.due ?? '9').localeCompare(b.due ?? '9') || (b.priority === 'alta' ? 1 : 0) - (a.priority === 'alta' ? 1 : 0))
        const blocks: { t: Task; date: string; start: string; end: string }[] = []
        const already = new Set(d.events.filter(e => e.title.startsWith('Foco: ')).map(e => e.title.slice(6)))
        let day = new Date(); if (new Date().getHours() >= 16) day = nextWorkday(day)
        const busy = (ds: string) => eventsOn(d.events, ds).map(e => [toMin(e.start), toMin(e.end)])
        for (const t of open) {
          if (already.has(t.title)) continue
          let left = Math.max(30, Math.ceil(Math.min(t.estimate! * 60, 240) / 30) * 30)
          for (let k = 0; k < 10 && left > 0; k++) {
            const ds = iso(day); if (day.getDay() === 0 || day.getDay() === 6) { day = nextWorkday(day); continue }
            const b = [...busy(ds), ...blocks.filter(x => x.date === ds).map(x => [toMin(x.start), toMin(x.end)])]
            let s = ds === today() ? Math.max(480, Math.ceil((new Date().getHours() * 60 + new Date().getMinutes()) / 30) * 30) : 480
            while (s < 1020 && left > 0) {
              const e = Math.min(s + Math.min(left, 120), 1020)
              if (e - s < 30) break
              if (b.some(([a, z]) => s < z && e > a) || (s < 780 && e > 720)) { s += 30; continue }
              blocks.push({ t, date: ds, start: `${pad(s / 60 | 0)}:${pad(s % 60)}`, end: `${pad(e / 60 | 0)}:${pad(e % 60)}` }); left -= e - s; s = e + 15
            }
            if (left > 0) day = nextWorkday(day)
          }
        }
        if (!blocks.length) return { text: 'Nenhuma tarefa com horas estimadas precisando de blocos (ou todas já têm foco agendado).' }
        return {
          text: blocks.map(b => `• ${WD[new Date(b.date + 'T12:00').getDay()]} ${fmt(b.date)} ${b.start}–${b.end}  ${b.t.title}`).join('\n'),
          action: { label: `Criar ${blocks.length} bloco(s) na agenda`, run: () => { blocks.forEach(b => store.upsertEvent({ title: `Foco: ${b.t.title}`, date: b.date, start: b.start, end: b.end, projectId: b.t.projectId })); store.toast('Blocos de foco criados') } },
        }
      },
    },
    {
      id: 'status', icon: '✎', name: 'Relatório semanal', desc: 'Escreve o resumo da semana (feito, em andamento, riscos) pronto para copiar e mandar ao gestor.',
      run: d => {
        const ws = iso(startOfWeek(new Date(), d.settings.weekStart)), we = iso(addDays(new Date(ws + 'T12:00'), 7)), nx = iso(addDays(new Date(ws + 'T12:00'), 14))
        const m = metrics(d), P = (id?: string) => d.projects.find(p => p.id === id)?.name ?? 'Geral'
        const done = d.tasks.filter(t => t.doneAt && t.doneAt >= ws && t.doneAt < we)
        const next = d.tasks.filter(t => t.status !== 'done' && t.due && t.due >= today() && t.due < nx)
        const body = [`# Status · semana de ${fmt(ws)}`, '', '## ✓ Concluído', ...(done.length ? done.map(t => `- ${t.title} (${P(t.projectId)})`) : ['- —']),
          '', '## → Próximos passos', ...(next.length ? next.map(t => `- ${t.title} — ${fmt(t.due)} (${P(t.projectId)})`) : ['- —']),
          '', '## ⚠ Riscos e atrasos', ...([...m.overdueList, ...m.atRisk].length ? [...m.overdueList, ...m.atRisk].map(t => `- ${t.title} — prazo ${fmt(t.due)}`) : ['- Sem riscos no momento']),
          '', `> Entregas no prazo: **${m.onTimeRate}%** · ${m.open} ativas · ${m.openHours}h estimadas #status`].join('\n')
        return { text: body, action: { label: 'Salvar como nota', run: () => { store.upsertNote({ title: `Status ${fmt(ws)}`, folder: 'Relatórios', body, tags: ['status'] }); store.toast('Relatório salvo em Notas') } } }
      },
    },
    {
      id: 'faxina', icon: '✧', name: 'Faxina', desc: 'Acha tarefas paradas há muito tempo ou sem prazo, para você decidir o que fazer com elas.',
      run: d => {
        const open = d.tasks.filter(t => t.status !== 'done')
        const noDue = open.filter(t => !t.due), noProj = open.filter(t => !t.projectId), noEst = open.filter(t => !t.estimate)
        const stale = open.filter(t => t.status === 'doing' && t.start && t.start < iso(addDays(new Date(), -14)))
        const lines = [
          noDue.length && `Sem prazo (${noDue.length}): ${noDue.map(t => t.title).join(', ')}`,
          noProj.length && `Sem projeto (${noProj.length}): ${noProj.map(t => t.title).join(', ')}`,
          noEst.length && `Sem estimativa (${noEst.length}): ${noEst.map(t => t.title).join(', ')}`,
          stale.length && `Em andamento há +14 dias (${stale.length}): ${stale.map(t => t.title).join(', ')}`,
        ].filter(Boolean)
        return { text: lines.length ? lines.join('\n\n') : 'Base limpinha ✓' }
      },
    },
  ]
}

/**
 * Agendamento: diz se a rotina deve rodar agora.
 * dia: -1 = todo dia, 0..6 = domingo..sábado. Roda uma vez por horário marcado,
 * mesmo que o app só seja aberto depois (até 12 h de atraso).
 */
export function slotDue(a: RotinaAgenda, now = new Date()): string | null {
  if (!a?.on) return null
  const [h, m] = (a.hora || '08:00').split(':').map(Number)
  for (const back of [0, 1]) {
    const day = addDays(now, -back)
    if (a.dia !== -1 && day.getDay() !== a.dia) continue
    const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m || 0)
    if (at > now || now.getTime() - at.getTime() > 12 * 36e5) continue
    const key = `${iso(day)}T${a.hora}`
    return a.ultimo && a.ultimo >= key ? null : key
  }
  return null
}

// resultados de rotinas agendadas que ainda não foram vistos (abertos na tela Rotinas)
const READY = 'kairotec:rotinas-prontas'
export function markReady(id: string) {
  try { const l: string[] = JSON.parse(localStorage.getItem(READY) ?? '[]'); if (!l.includes(id)) localStorage.setItem(READY, JSON.stringify([...l, id])) } catch { /* sem acesso */ }
}
export function takeReady(): string[] {
  try { const l: string[] = JSON.parse(localStorage.getItem(READY) ?? '[]'); localStorage.removeItem(READY); return l } catch { return [] }
}
