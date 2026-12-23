import type { Data } from './types'
import { addDays, iso, startOfWeek, daysBetween, WD, parse } from './date'
import { hoursOf } from './recur'

/** Indicadores do painel de BI pessoal para os últimos `days` dias. */
export function insights(d: Data, days: number, now = new Date()) {
  const from = iso(addDays(now, -days)), fromIso = addDays(now, -days).toISOString()
  const to = iso(now) + '\uffff'
  const done = d.tasks.filter(t => t.status === 'done' && t.doneAt && t.doneAt >= from && t.doneAt <= to)
  const withDue = done.filter(t => t.due)
  const onTime = withDue.filter(t => t.doneAt! <= t.due!)
  const lead = done.map(t => daysBetween(t.createdAt.slice(0, 10), t.doneAt!)).filter(n => n >= 0)
  const avgLead = lead.length ? Math.round((lead.reduce((a, b) => a + b, 0) / lead.length) * 10) / 10 : 0
  const hours = d.tasks.reduce((s, t) => s + hoursOf(t, fromIso, now.toISOString()), 0)
  const meetingH = d.events.filter(e => e.date >= from && e.date <= iso(now)).reduce((s, e) => {
    const [a, b] = [e.start, e.end].map(x => +x.slice(0, 2) * 60 + +x.slice(3)); return s + Math.max(0, b - a) / 60
  }, 0)

  const byProject = [...d.projects.map(p => ({ id: p.id, name: p.name, color: p.color })), { id: undefined as string | undefined, name: 'Sem projeto', color: 'var(--faint)' }].map(p => {
    const ts = d.tasks.filter(t => t.projectId === p.id)
    const dn = done.filter(t => t.projectId === p.id), dl = dn.filter(t => t.due), ot = dl.filter(t => t.doneAt! <= t.due!)
    const ld = dn.map(t => daysBetween(t.createdAt.slice(0, 10), t.doneAt!)).filter(n => n >= 0)
    return { ...p, hours: Math.round(ts.reduce((s, t) => s + hoursOf(t, fromIso, now.toISOString()), 0) * 10) / 10, done: dn.length,
      onTime: dl.length ? Math.round((ot.length / dl.length) * 100) : null, lead: ld.length ? Math.round(ld.reduce((a, b) => a + b, 0) / ld.length * 10) / 10 : null,
      est: ts.filter(t => t.status !== 'done').reduce((s, t) => s + (t.estimate ?? 0), 0) }
  }).filter(p => p.hours || p.done || p.est)

  const nWeeks = Math.min(12, Math.max(4, Math.ceil(days / 7)))
  const ws0 = startOfWeek(now, d.settings.weekStart)
  const weeks = Array.from({ length: nWeeks }, (_, i) => {
    const a = addDays(ws0, (i - nWeeks + 1) * 7), A = iso(a), B = iso(addDays(a, 7))
    const dn = d.tasks.filter(t => t.doneAt && t.doneAt >= A && t.doneAt < B)
    return { label: `${a.getDate()}/${a.getMonth() + 1}`, done: dn.length, late: dn.filter(t => t.due && t.doneAt! > t.due).length,
      hours: Math.round(d.tasks.reduce((s, t) => s + hoursOf(t, a.toISOString(), addDays(a, 7).toISOString()), 0) * 10) / 10 }
  })
  const weekday = Array.from({ length: 7 }, (_, i) => ({ day: WD[i], n: done.filter(t => parse(t.doneAt!).getDay() === i).length }))
  const estVsReal = done.filter(t => t.estimate && t.timeLog?.length).map(t => ({ title: t.title, est: t.estimate!, real: Math.round(hoursOf(t) * 10) / 10 }))

  return {
    done: done.length, onTimeRate: withDue.length ? Math.round((onTime.length / withDue.length) * 100) : null,
    avgLead, hours: Math.round(hours * 10) / 10, meetingH: Math.round(meetingH * 10) / 10,
    byProject, weeks, weekday, estVsReal,
    late: d.tasks.filter(t => t.status !== 'done' && t.due && t.due < iso(now)).length,
  }
}

/** Faixas de horário do mapa de calor (dia da semana × hora em que a entrega foi concluída). */
export const FAIXAS = ['7h', '9h', '11h', '13h', '15h', '17h', '19h+'] as const
const faixa = (h: number) => h < 9 ? 0 : h >= 19 ? 6 : Math.floor((h - 7) / 2)

/** Mapa de calor: linhas = dias (Dom..Sáb), colunas = FAIXAS. Só conta entregas com horário. */
export function mapaCalor(d: Data, days: number, now = new Date()): number[][] {
  const from = iso(addDays(now, -days)), m = Array.from({ length: 7 }, () => Array(FAIXAS.length).fill(0) as number[])
  for (const t of d.tasks) {
    if (t.status !== 'done' || !t.doneAt || t.doneAt.length <= 10 || t.doneAt < from) continue
    const dt = new Date(t.doneAt); if (isNaN(+dt)) continue
    m[dt.getDay()][faixa(dt.getHours())]++
  }
  return m
}

/** Horas de foco (cronômetro) por dia da semana × faixa de horário, em horas com 1 casa. */
export function mapaFoco(d: Data, days: number, now = new Date()): number[][] {
  const from = addDays(now, -days).getTime(), m = Array.from({ length: 7 }, () => Array(FAIXAS.length).fill(0) as number[])
  for (const t of d.tasks) for (const l of t.timeLog ?? []) {
    let a = Date.parse(l.start); const b = Date.parse(l.end); if (isNaN(a) || isNaN(b) || b < from) continue
    // reparte o trecho hora a hora
    while (a < b) { const dt = new Date(a), fim = Math.min(b, new Date(dt.getFullYear(), dt.getMonth(), dt.getDate(), dt.getHours() + 1).getTime()); m[dt.getDay()][faixa(dt.getHours())] += (fim - a) / 36e5; a = fim }
  }
  return m.map(r => r.map(x => Math.round(x * 10) / 10))
}

/** Meta do mês: % de entregas no prazo neste mês (das que tinham prazo) e quantas faltam para bater a meta. */
export function metaDoMes(d: Data, meta: number, now = new Date()) {
  const ini = iso(new Date(now.getFullYear(), now.getMonth(), 1))
  const feitas = d.tasks.filter(t => t.status === 'done' && t.doneAt && t.doneAt >= ini && t.due)
  const ok = feitas.filter(t => t.doneAt!.slice(0, 10) <= t.due!).length
  const pct = feitas.length ? Math.round(ok / feitas.length * 100) : null
  return { pct, total: feitas.length, ok, bateu: pct !== null && pct >= meta }
}

/** Este mês × mês passado: horas de foco e entregas por projeto. */
export function mesAMes(d: Data, now = new Date()) {
  const ini = new Date(now.getFullYear(), now.getMonth(), 1), iniAnt = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  const fim = new Date(now.getFullYear(), now.getMonth() + 1, 1)
  const faixa = (a: Date, b: Date) => ({ a: a.toISOString(), b: b.toISOString(), da: iso(a), db: iso(addDays(b, -1)) + '\uffff' })
  const este = faixa(ini, fim), ant = faixa(iniAnt, ini)
  const conta = (f: ReturnType<typeof faixa>, pid?: string | null) => {
    const ts = pid === null ? d.tasks : d.tasks.filter(t => t.projectId === (pid ?? undefined))
    return { h: Math.round(ts.reduce((s, t) => s + hoursOf(t, f.a, f.b), 0) * 10) / 10, n: ts.filter(t => t.status === 'done' && t.doneAt && t.doneAt >= f.da && t.doneAt <= f.db).length }
  }
  const nomeMes = (x: Date) => x.toLocaleDateString('pt-BR', { month: 'long' })
  const linhas = [...d.projects.map(p => ({ id: p.id as string | undefined, name: p.name, color: p.color })), { id: undefined as string | undefined, name: 'Sem projeto', color: 'var(--faint)' }]
    .map(p => ({ ...p, agora: conta(este, p.id), antes: conta(ant, p.id) }))
    .filter(p => p.agora.h || p.agora.n || p.antes.h || p.antes.n)
    .sort((a, b) => b.agora.h - a.agora.h || b.agora.n - a.agora.n)
  return { mes: nomeMes(ini), mesAnt: nomeMes(iniAnt), total: { agora: conta(este, null), antes: conta(ant, null) }, linhas }
}
