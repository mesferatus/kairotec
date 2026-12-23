import type { CalEvent, Task } from './types'
import { eventsOn } from './recur'
import { addDays, iso, pad, toMin } from './date'

export type Vaga = { date: string; start: string; end: string }
const hm = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`

/** Horários livres de `dur` minutos nos próximos dias úteis, entre `de` e `ate` horas (a cada 30 min). */
export function horariosLivres(events: CalEvent[], desde: Date, dias: number, dur = 60, de = 8, ate = 18, max = 40, ocupados: Vaga[] = []): Vaga[] {
  const out: Vaga[] = []
  for (let i = 0; i < dias && out.length < max; i++) {
    const d = addDays(desde, i); if (d.getDay() === 0 || d.getDay() === 6) continue
    const ds = iso(d)
    const busy = [...eventsOn(events, ds), ...ocupados.filter(o => o.date === ds)].map(e => [toMin(e.start), toMin(e.end)] as const)
    let m = de * 60
    if (i === 0) { const agora = desde.getHours() * 60 + desde.getMinutes(); m = Math.max(m, Math.ceil(agora / 30) * 30) }
    for (; m + dur <= ate * 60 && out.length < max; m += 30) {
      if (busy.some(([a, b]) => m < b && m + dur > a)) continue
      out.push({ date: ds, start: hm(m), end: hm(m + dur) }); m += dur - 30
    }
  }
  return out
}

/** Reserva blocos de foco para as tarefas abertas que vencem logo (uma vaga por tarefa, as mais urgentes primeiro). */
export function planoFoco(tasks: Task[], events: CalEvent[], desde: Date, dias = 5): { task: Task; vaga: Vaga }[] {
  const lim = iso(addDays(desde, dias + 2))
  const fila = tasks.filter(t => t.status !== 'done' && t.due && t.due <= lim).sort((a, b) => a.due!.localeCompare(b.due!) || (a.priority === 'alta' ? -1 : 1))
  const out: { task: Task; vaga: Vaga }[] = [], ocupados: Vaga[] = []
  for (const t of fila.slice(0, 8)) {
    const dur = Math.min(180, Math.max(30, Math.round((t.estimate ?? 1) * 2) * 30))
    const v = horariosLivres(events, desde, dias, dur, 8, 18, 40, ocupados).find(x => x.date <= t.due!)
    if (v) { out.push({ task: t, vaga: v }); ocupados.push(v) }
  }
  return out
}
