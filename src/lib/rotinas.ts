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
  guardarNoDiario: (dia: string, p: { fechamento: string }) => void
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
    {
      id: 'fechamento', icon: '🌙', name: 'Fechamento do dia', desc: 'No fim do expediente: o que você fez hoje, o que ficou e o que puxar para amanhã. Guarda no Diário.',
      run: d => {
        const t = today(), amanha = iso(nextWorkday(new Date()))
        const feitas = d.tasks.filter(x => x.doneAt === t)
        const ficou = d.tasks.filter(x => x.status !== 'done' && x.due && x.due <= t)
        const amanhaT = d.tasks.filter(x => x.status !== 'done' && x.due === amanha)
        const evAm = eventsOn(d.events, amanha).sort((a, b) => a.start.localeCompare(b.start))
        const body = [`# Fechamento · ${fmt(t)}`, '', '## ✓ Feito hoje', ...(feitas.length ? feitas.map(x => `- ${x.title}`) : ['- nada marcado como concluído']),
          '', '## ↻ Ficou para depois', ...(ficou.length ? ficou.map(x => `- ${x.title}${x.due! < t ? ` (era ${fmt(x.due)})` : ''}`) : ['- nada pendente 🎉']),
          '', `## → Amanhã (${WD[new Date(amanha + 'T12:00').getDay()]} ${fmt(amanha)})`, ...evAm.map(e => `- ${e.start} ${e.title}`), ...amanhaT.map(x => `- [ ] ${x.title}`), ...(!evAm.length && !amanhaT.length ? ['- dia livre por enquanto'] : [])].join('\n')
        return {
          text: body,
          action: { label: ficou.length ? `Guardar no Diário e passar ${ficou.length} para amanhã` : 'Guardar no Diário', run: () => {
            store.guardarNoDiario(t, { fechamento: body })
            ficou.forEach(x => store.upsertTask({ id: x.id, due: amanha }))
            store.toast(ficou.length ? 'Guardado no Diário e pendências passadas para amanhã' : 'Guardado no Diário')
          } },
        }
      },
    },
    {
      id: 'reunioes', icon: '🗓', name: 'Preparar reuniões', desc: 'Lista as reuniões de amanhã e cria uma nota de pauta para cada uma, já com as tarefas do projeto ligadas.',
      run: d => {
        const amanha = iso(nextWorkday(new Date()))
        const evs = eventsOn(d.events, amanha).filter(e => !e.title.startsWith('Foco: ')).sort((a, b) => a.start.localeCompare(b.start))
        if (!evs.length) return { text: `Nenhuma reunião em ${fmt(amanha)}. Dia bom para foco.` }
        const P = (id?: string) => d.projects.find(p => p.id === id)?.name
        const pauta = (e: CalEvent) => {
          const tarefas = d.tasks.filter(x => x.status !== 'done' && e.projectId && x.projectId === e.projectId).slice(0, 6)
          return [`# Pauta · ${e.title}`, `${fmt(amanha)} · ${e.start}–${e.end}${e.location ? ` · ${e.location}` : ''}${P(e.projectId) ? ` · ${P(e.projectId)}` : ''}`, '', '## Objetivo', '- ', '', '## Pontos', '- ', ...(tarefas.length ? ['', '## Tarefas do projeto', ...tarefas.map(x => `- [ ] ${x.title}${x.due ? ` (${fmt(x.due)})` : ''}`)] : []), '', '## Decisões', '- ', '', '## Próximos passos', '- [ ] '].join('\n')
        }
        return {
          text: evs.map(e => `• ${e.start}–${e.end}  ${e.title}${P(e.projectId) ? ` · ${P(e.projectId)}` : ''}`).join('\n'),
          action: { label: `Criar ${evs.length} ${evs.length === 1 ? 'pauta' : 'pautas'} em Notas`, run: () => { evs.forEach(e => store.upsertNote({ title: `Pauta: ${e.title} (${fmt(amanha)})`, folder: 'Reuniões', body: pauta(e), tags: ['pauta'] })); store.toast('Pautas criadas em Notas') } },
        }
      },
    },
    {
      id: 'prioridades', icon: '🎯', name: 'Prioridades da semana', desc: 'Escolhe as 5 entregas mais importantes da semana (prazo, prioridade e tamanho) e marca como prioridade alta.',
      run: d => {
        const fim = iso(addDays(startOfWeek(new Date(), d.settings.weekStart), 7))
        const peso = (x: Task) => (x.due && x.due < fim ? 0 : 10) + ({ alta: 0, media: 3, baixa: 6 }[x.priority] ?? 3) + (x.due ? 0 : 4) + (x.status === 'doing' ? -2 : 0)
        const top = d.tasks.filter(x => x.status !== 'done').sort((a, b) => peso(a) - peso(b) || (a.due ?? '9').localeCompare(b.due ?? '9')).slice(0, 5)
        if (!top.length) return { text: 'Nenhuma tarefa aberta. Semana livre ✿' }
        const sobe = top.filter(x => x.priority !== 'alta')
        return {
          text: top.map((x, i) => `${i + 1}. ${x.title}${x.due ? ` — ${fmt(x.due)}` : ''}${x.priority === 'alta' ? ' 🔥' : ''}`).join('\n'),
          action: sobe.length ? { label: `Marcar ${sobe.length} como prioridade alta`, run: () => { sobe.forEach(x => store.upsertTask({ id: x.id, priority: 'alta' })); store.toast('Prioridades marcadas 🎯') } } : undefined,
        }
      },
    },
    {
      id: 'pausas', icon: '🧘', name: 'Pausas do dia', desc: 'Acha os buracos entre reuniões de hoje e sugere pausas curtas (água, alongar, almoço sem tela).',
      run: d => {
        const t = today(), evs = eventsOn(d.events, t).map(e => [toMin(e.start), toMin(e.end)] as const).sort((a, b) => a[0] - b[0])
        const agora = new Date().getHours() * 60 + new Date().getMinutes()
        const livres: [number, number][] = []; let c = Math.max(agora, 480)
        for (const [a, b] of evs) { if (a - c >= 20) livres.push([c, a]); c = Math.max(c, b) }
        if (1080 - c >= 20) livres.push([c, 1080])
        const ideias = ['💧 água + levantar', '🙆 alongar 5 min', '🚶 volta rápida', '🍱 almoço sem tela', '👀 descansar os olhos (20-20-20)']
        const hm = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`
        if (!livres.length) return { text: 'Dia corrido: tente 2 min de alongamento entre uma reunião e outra 🙆' }
        return { text: livres.slice(0, 5).map(([a, b], i) => `• ${hm(a)}–${hm(Math.min(b, a + 15))}  ${ideias[i % ideias.length]}`).join('\n') }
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
