/** Planejamento do dia: resumo da manhã, horários livres e sugestão de foco. */
import type { Data } from './types'
import { lateForecast } from './kaiplus'
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const toMin = (hm: string) => { const [h, m] = hm.split(':').map(Number); return h * 60 + (m || 0) }
const hm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

/** Resumo da manhã que a Kai fala/mostra ao abrir o app no dia. */
export function morningBrief(d: Data, now = new Date()): string {
  const hoje = iso(now), nome = d.settings.userName?.split(' ')[0]
  const h = now.getHours(), oi = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
  const open = d.tasks.filter(t => t.status !== 'done')
  const due = open.filter(t => t.due === hoje), late = open.filter(t => t.due && t.due < hoje)
  const ev = d.events.filter(e => e.date === hoje).sort((a, b) => a.start.localeCompare(b.start))
  const parts = [`${oi}${nome ? ', ' + nome : ''}!`]
  if (!due.length && !ev.length && !late.length) parts.push('Hoje está livre. Ótimo dia para adiantar algo importante.')
  else {
    if (due.length) parts.push(`Você tem ${due.length} ${due.length === 1 ? 'entrega' : 'entregas'} hoje${due.length <= 2 ? ': ' + due.map(t => t.title).join(' e ') : ''}.`)
    if (ev.length) parts.push(`${ev.length === 1 ? 'Um compromisso' : ev.length + ' compromissos'}, o primeiro às ${ev[0].start}${ev.length === 1 ? ' — ' + ev[0].title : ''}.`)
    if (late.length) parts.push(`E ${late.length} ${late.length === 1 ? 'coisa atrasada' : 'coisas atrasadas'} esperando você.`)
  }
  try { const f = lateForecast(d, now); if (f.risco.length) parts.push(`No seu ritmo, ${f.risco[0].t.title} pode atrasar.`) } catch { /* sem dados */ }
  return parts.join(' ')
}

/** Horários livres do dia (entre inicio e fim), descontando compromissos. */
export function freeSlots(d: Data, day: string, from = '08:00', to = '18:00', minLen = 45): { start: string; end: string }[] {
  const busy = d.events.filter(e => e.date === day).map(e => [toMin(e.start), toMin(e.end)] as const).sort((a, b) => a[0] - b[0])
  const out: { start: string; end: string }[] = []
  let cur = toMin(from); const end = toMin(to)
  const now = new Date(); if (day === iso(now)) cur = Math.max(cur, Math.ceil((now.getHours() * 60 + now.getMinutes()) / 15) * 15)
  for (const [s, e] of busy) { if (s - cur >= minLen) out.push({ start: hm(cur), end: hm(s) }); cur = Math.max(cur, e) }
  if (end - cur >= minLen) out.push({ start: hm(cur), end: hm(end) })
  return out
}

/** Sugere blocos de foco: as tarefas mais urgentes nos horários livres (até 2h por bloco). */
export function suggestFocus(d: Data, day: string): { taskId: string; title: string; start: string; end: string }[] {
  const tasks = d.tasks.filter(t => t.status !== 'done').sort((a, b) => {
    const pa = { alta: 0, media: 1, baixa: 2 }[a.priority], pb = { alta: 0, media: 1, baixa: 2 }[b.priority]
    return (a.due ?? '9999').localeCompare(b.due ?? '9999') || pa - pb
  })
  const out: { taskId: string; title: string; start: string; end: string }[] = []
  let i = 0
  for (const s of freeSlots(d, day)) {
    let cur = toMin(s.start); const end = toMin(s.end)
    while (i < tasks.length && end - cur >= 45) {
      const len = Math.min(120, Math.max(45, Math.round((tasks[i].estimate ?? 1) * 60 / 15) * 15), end - cur)
      out.push({ taskId: tasks[i].id, title: tasks[i].title, start: hm(cur), end: hm(cur + len) })
      cur += len + 15; i++
    }
    if (out.length >= 4) break
  }
  return out.slice(0, 4)
}
