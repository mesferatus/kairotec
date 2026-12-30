import type { CalEvent, Repeat, Task } from './types'
import { parse } from './date'

/** Eventos que acontecem em um dia, incluindo as repetições (diária, semanal, mensal). */
export function eventsOn(events: CalEvent[], ds: string): CalEvent[] {
  const d = parse(ds)
  return events.filter(e => {
    if (e.date === ds) return !(e.repeat && e.excecoes?.includes(ds)) // o 1º dia da série também pode ser pulado
    if (e.ateDia && !e.repeat && ds > e.date && ds <= e.ateDia) return true
    if (!e.repeat || ds < e.date || (e.until && ds > e.until) || e.excecoes?.includes(ds)) return false
    const b = parse(e.date)
    if (e.repeat === 'cada_n_semanas') { const dias = Math.round((d.getTime() - b.getTime()) / 864e5); return dias % (7 * Math.max(1, e.repeatN ?? 3)) === 0 }
    if (e.repeat === 'dia_util_mes') return util(d) && diaUtilDoMes(d) === diaUtilDoMes(b)
    if (e.repeat === 'anual') return d.getMonth() === b.getMonth() && noDia(d, b)
    if (e.repeat === 'diaria') return d.getDay() !== 0 && d.getDay() !== 6
    if (e.repeat === 'semanal') return d.getDay() === b.getDay()
    if (e.repeat === 'quinzenal') return Math.round((d.getTime() - b.getTime()) / 864e5) % 14 === 0
    if (e.repeat === 'mensal_semana') return d.getDay() === b.getDay() && nthOf(d) === nthOf(b)
    return noDia(d, b)
  }).map(e => e.date === ds ? e : { ...e, date: ds })
}

/** Horas registradas no cronômetro (opcionalmente só entre duas datas ISO). */
export function hoursOf(t: Task, from?: string, to?: string) {
  return (t.timeLog ?? []).filter(l => (!from || l.start >= from) && (!to || l.start <= to))
    .reduce((s, l) => s + (new Date(l.end).getTime() - new Date(l.start).getTime()) / 3600000, 0)
}

/** mesmo dia do mês; se o mês é mais curto (31 em fevereiro), vale o último dia dele */
const noDia = (d: Date, b: Date) => d.getDate() === Math.min(b.getDate(), new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())
const util = (d: Date) => d.getDay() !== 0 && d.getDay() !== 6
/** Qual dia útil do mês é esta data (1º, 2º…); fim de semana conta como o próximo dia útil. */
export function diaUtilDoMes(d: Date): number {
  let n = 0
  for (let x = new Date(d.getFullYear(), d.getMonth(), 1); x <= d; x.setDate(x.getDate() + 1)) if (util(x)) n++
  return util(d) ? n : n + 1
}
/** O n-ésimo dia útil de um mês (se o mês tiver menos, o último). */
function nesimoDiaUtil(y: number, m: number, n: number): Date {
  const x = new Date(y, m, 1); let k = 0, ult = new Date(x)
  while (x.getMonth() === m) { if (util(x)) { k++; ult = new Date(x); if (k === n) return ult } x.setDate(x.getDate() + 1) }
  return ult
}
/** Qual ocorrência do dia da semana no mês (1ª, 2ª… ; 5 = última). */
const nthOf = (d: Date) => Math.min(5, Math.ceil(d.getDate() / 7))
const ORD = ['', '1ª', '2ª', '3ª', '4ª', 'última']
const WD = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
/** Texto da regra, ex.: "toda 1ª segunda do mês". */
export function repeatText(r: Repeat, base: Date, n?: number): string {
  if (r === 'mensal_semana') return `toda ${ORD[nthOf(base)]} ${WD[base.getDay()]} do mês`
  if (r === 'cada_n_semanas') return `a cada ${Math.max(1, n ?? 3)} semanas (${WD[base.getDay()]})`
  if (r === 'dia_util_mes') return `todo ${diaUtilDoMes(base)}º dia útil do mês`
  if (r === 'anual') return `todo ano em ${String(base.getDate()).padStart(2, '0')}/${String(base.getMonth() + 1).padStart(2, '0')}`
  return { diaria: 'todo dia útil', semanal: `toda ${WD[base.getDay()]}`, quinzenal: 'a cada 15 dias', mensal: `todo dia ${base.getDate()}` }[r]
}
/** Próxima data depois de base, seguindo a regra. */
export function nextDate(base: Date, r: Repeat, cada?: number): Date {
  const d = new Date(base)
  if (r === 'cada_n_semanas') { d.setDate(d.getDate() + 7 * Math.max(1, cada ?? 3)); return d }
  if (r === 'dia_util_mes') return nesimoDiaUtil(base.getMonth() === 11 ? base.getFullYear() + 1 : base.getFullYear(), (base.getMonth() + 1) % 12, diaUtilDoMes(base))
  if (r === 'anual') return new Date(base.getFullYear() + 1, base.getMonth(), Math.min(base.getDate(), new Date(base.getFullYear() + 1, base.getMonth() + 1, 0).getDate()))
  if (r === 'diaria') { do d.setDate(d.getDate() + 1); while (d.getDay() === 0 || d.getDay() === 6); return d }
  if (r === 'semanal') { d.setDate(d.getDate() + 7); return d }
  if (r === 'quinzenal') { d.setDate(d.getDate() + 14); return d }
  if (r === 'mensal') return new Date(base.getFullYear(), base.getMonth() + 1, Math.min(base.getDate(), new Date(base.getFullYear(), base.getMonth() + 2, 0).getDate()))
  // mesmo "nº dia da semana" no mês seguinte (5 = último)
  const n = nthOf(base), wd = base.getDay(), y = base.getFullYear(), m = base.getMonth() + 1
  if (n === 5) { const last = new Date(y, m + 1, 0); while (last.getDay() !== wd) last.setDate(last.getDate() - 1); return last }
  const first = new Date(y, m, 1); while (first.getDay() !== wd) first.setDate(first.getDate() + 1); first.setDate(first.getDate() + (n - 1) * 7); return first
}
