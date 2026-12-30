import type { Repeat, Priority, Project } from './types'
import { addDays, iso, pad, plusHour } from './date'

/*
 * Interpreta uma frase em português e devolve o que criar.
 *   "Reunião com fornecedor amanhã 14h #bi"        → evento amanhã 14:00–15:00 no projeto BI
 *   "Almoço sexta meio-dia"                        → evento sexta 12:00–13:00
 *   "Entregar dashboard sexta !alta ~4h"           → tarefa com prazo na sexta, prioridade alta, 4h
 *   "nota: ideias para o modelo de estoque #ideia" → nota
 */
export type Kind = 'task' | 'event' | 'note'
export interface Parsed {
  kind: Kind
  title: string
  date?: string
  start?: string
  end?: string
  projectId?: string
  priority?: Priority
  estimate?: number
  repeat?: Repeat
  repeatN?: number
  tags: string[]
}

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const WEEK: Record<string, number> = { dom: 0, domingo: 0, seg: 1, segunda: 1, ter: 2, terca: 2, qua: 3, quarta: 3, qui: 4, quinta: 4, sex: 5, sexta: 5, sab: 6, sabado: 6 }

/** data que existe mesmo; sem ano, a próxima a partir de `base` (29/02 vai para o próximo ano bissexto) */
function dataValida(dia: number, mes: number, ano: number | undefined, base: Date): Date | undefined {
  const min = new Date(base.getFullYear(), base.getMonth(), base.getDate())
  for (let y = ano ?? base.getFullYear(), fim = ano ?? y + 8; y <= fim; y++) {
    const d = new Date(y, mes, dia, 12)
    if (d.getDate() === dia && d.getMonth() === mes && (ano !== undefined || d >= min)) return d
  }
}
/** próximo mês (contando este) que tem esse dia, de hoje em diante */
function proximoDia(dia: number, base: Date): Date | undefined {
  if (dia < 1 || dia > 31) return
  const min = new Date(base.getFullYear(), base.getMonth(), base.getDate())
  for (let k = 0; k < 4; k++) { const d = new Date(base.getFullYear(), base.getMonth() + k, dia, 12); if (d.getDate() === dia && d >= min) return d }
}

export function parseQuick(input: string, projects: Project[], now = new Date()): Parsed {
  let s = ` ${input.trim()} `
  const out: Parsed = { kind: 'task', title: '', tags: [] }
  const take = (re: RegExp, fn: (m: RegExpMatchArray) => void | false) => {
    const m = s.match(re); if (m && fn(m) !== false) s = s.replace(m[0], ' ') // false: não vale (dia 32, 25h), o texto fica como está
  }

  // jeito falado: "cria (uma) tarefa X, prazo sexta, projeto Y, prioridade alta"
  s = s.replace(/^\s*(?:kai,?\s+)?(?:cria|criar|crie|adiciona|anota|coloca)\s+(?:uma?\s+)?(tarefa|nota|evento|reuni[aã]o)\s+/i, (_, k: string) => ` ${/nota/i.test(k) ? 'nota' : /tarefa/i.test(k) ? 'tarefa' : 'evento'}: `)
  s = s.replace(/,?\s+(?:no |do |para o |pro )?projeto\s+([\p{L}\w-]+)/giu, ' #$1')
  s = s.replace(/,?\s+(?:com )?(?:prazo|vence|vencimento|para)\s+(?:at[eé]\s+|para\s+|pra\s+)?(?=(hoje|amanh|segunda|ter[cç]a|quarta|quinta|sexta|s[aá]bado|domingo|dia\s|\d))/giu, ' ')
  s = s.replace(/,?\s+prioridade\s+(alta|urgente)/giu, ' !alta').replace(/,?\s+prioridade\s+(baixa)/giu, ' !baixa').replace(/,?\s+prioridade\s+(m[eé]dia|normal)/giu, ' ')
  s = s.replace(/(\s*,)+\s*$/, ' ')

  // tipo explícito
  take(/^\s*(nota|note)\s*:\s*/i, () => { out.kind = 'note' })
  take(/^\s*(evento|reuniao|reunião)\s*:\s*/i, () => { out.kind = 'event' })
  take(/^\s*(tarefa|task)\s*:\s*/i, () => { out.kind = 'task' })

  // recorrência: "todo dia", "toda segunda", "semanal", "mensal"
  // "toda 1ª segunda do mês", "toda última sexta do mês" → mesma posição no mês; data = próxima ocorrência
  take(/\s(?:tod[ao]|a)\s+(1|2|3|4|primeir|segund|terceir|quart|[uú]ltim)[aªo]?\s+(domingo|segunda|ter[cç]a|quarta|quinta|sexta|s[aá]bado)(?:-feira)?\s+(?:do|de cada)\s+m[eê]s(?=\s)/i, m => {
    const k = norm(m[1]), n = /^(1|primeir)/.test(k) ? 1 : /^(2|segund)/.test(k) ? 2 : /^(3|terceir)/.test(k) ? 3 : /^(4|quart)/.test(k) ? 4 : 5
    const wd = WEEK[norm(m[2]).replace('-feira', '')]
    out.repeat = 'mensal_semana'
    for (let add = 0; add < 3; add++) {
      const y = now.getFullYear(), mo = now.getMonth() + add
      let d: Date
      if (n === 5) { d = new Date(y, mo + 1, 0); while (d.getDay() !== wd) d.setDate(d.getDate() - 1) }
      else { d = new Date(y, mo, 1); while (d.getDay() !== wd) d.setDate(d.getDate() + 1); d.setDate(d.getDate() + (n - 1) * 7) }
      if (d >= new Date(now.getFullYear(), now.getMonth(), now.getDate())) { out.date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; break }
    }
  })
  // "a cada 3 semanas", "todo ano", "todo 5º dia útil do mês"
  take(/\s(?:a cada|de) (\d{1,2}) (?:em \d{1,2} )?semanas(?=\s)/i, m => { const n = +m[1]; if (n === 1) out.repeat = 'semanal'; else if (n === 2) out.repeat = 'quinzenal'; else { out.repeat = 'cada_n_semanas'; out.repeatN = n } })
  take(/\s(todo ano|anualmente|todos os anos)(?=\s)/i, () => { out.repeat = 'anual' })
  take(/\s(?:todo|no)\s+(\d{1,2})[ºo°]?\s+dia [uú]til(?: do m[eê]s)?(?=\s)/i, m => {
    const n = Math.max(1, +m[1]); out.repeat = 'dia_util_mes'
    for (let add = 0; add < 3 && !out.date; add++) {
      const x = new Date(now.getFullYear(), now.getMonth() + add, 1); let k = 0
      while (x.getMonth() === (now.getMonth() + add) % 12) { if (x.getDay() !== 0 && x.getDay() !== 6 && ++k === n) break; x.setDate(x.getDate() + 1) }
      if (k === n && x >= new Date(now.getFullYear(), now.getMonth(), now.getDate())) out.date = `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
    }
  })
  take(/\s(a cada (15|quinze) dias|quinzenal(mente)?|de 15 em 15 dias)(?=\s)/i, () => { out.repeat = 'quinzenal' })
  // "todo dia 31": uma vez por mês ("todo dia 30 min de leitura" continua diário)
  take(/\stodo dia (\d{1,2})(?=\s)(?!\s(?:min|minutos?|h|hs|horas?|x|vezes|km|p[aá]ginas?|p[aá]gs?)\s)/i, m => {
    const d = proximoDia(+m[1], now); if (!d) return false
    out.repeat = 'mensal'; out.date = iso(d)
  })
  take(/\s(todo dia|todos os dias|diariamente)(?=\s)/i, () => { out.repeat = 'diaria' })
  take(/\s(toda semana|semanalmente)(?=\s)/i, () => { out.repeat = 'semanal' })
  take(/\s(todo m[eê]s|mensalmente)(?=\s)/i, () => { out.repeat = 'mensal' })
  take(/\s(?:tod[ao]s? ?a?s?) (domingo|segunda|ter[cç]a|quarta|quinta|sexta|s[aá]bado)s?(?:-feira)?(?=\s)/i, m => {
    out.repeat = 'semanal'; s = s + ` ${m[1]} `
  })

  // estimativa (~3h, ~30min)
  take(/\s~(\d+(?:[.,]\d+)?)\s*(h|min)\b/i, m => { const v = Number(m[1].replace(',', '.')); out.estimate = m[2].toLowerCase() === 'min' ? Math.round((v / 60) * 10) / 10 : v })

  // prioridade
  take(/\s(!alta|!!|urgente)(?=\s)/i, () => { out.priority = 'alta' })
  take(/\s(!media|!média|!)(?=\s)/i, () => { out.priority = 'media' })
  take(/\s(!baixa)(?=\s)/i, () => { out.priority = 'baixa' })

  // "meio-dia e meia", "meia-noite": viram número; meia-noite é a que fecha o dia dito ("sexta meia-noite" = 0h de sábado)
  s = s.replace(/(\d(?:h|:)?(?:\d{2})?)?(\s)(?:(?:ao|at[ée] o|às|as) )?meio[- ]dia( e meia)?(?=\s)/gi, (_, h: string | undefined, e: string, m?: string) => `${h ? `${h} às ` : e}${m ? '12h30' : '12h'}`)
  let meiaNoite = false
  s = s.replace(/(\d(?:h|:)?(?:\d{2})?)\s?(?:-|at[ée](?: a| à)?|[àa]s?)\s?meia[- ]noite(?=\s)/i, '$1 às 24h')
  take(/\s(?:[àa] )?meia[- ]noite(?=\s)/i, () => { out.start = '00:00'; meiaNoite = true })

  // horário: 14h, 14h30, 14:30, às 9, 14h-15h, 14h às 16h
  const T = String.raw`(\d{1,2})(?:(?:h|:)(\d{2})?|h)`
  const hora = (h: string, m?: string) => +h < 24 && +(m ?? 0) < 60 ? `${pad(+h)}:${m ?? '00'}` : undefined
  take(new RegExp(String.raw`\s(?:as|às|das|de)?\s?${T}\s?(?:-|ate|até|as|às|a)\s?${T}(?=\s)`, 'i'), m => {
    const a = hora(m[1], m[2]), b = m[3] === '24' ? '23:59' : hora(m[3], m[4]); if (!a || !b) return false
    out.start = a; out.end = b
  })
  if (!out.start) take(new RegExp(String.raw`\s(?:as|às)?\s?${T}(?=\s)`, 'i'), m => { const a = hora(m[1], m[2]); if (!a) return false; out.start = a })
  if (!out.start) take(/\s(?:as|às)\s(\d{1,2})(?=\s)/i, m => { const a = hora(m[1]); if (!a) return false; out.start = a })
  if (out.start && !out.end) out.end = plusHour(out.start)

  // datas
  const base = new Date(now); base.setHours(12, 0, 0, 0)
  take(/\sdepois de amanh[aã](?=\s)/i, () => { out.date = iso(addDays(base, 2)) })
  if (!out.date) take(/\samanh[aã](?=\s)/i, () => { out.date = iso(addDays(base, 1)) })
  if (!out.date) take(/\shoje(?=\s)/i, () => { out.date = iso(base) })
  // "daqui a 3 dias", "em 2 semanas", "daqui 1 mês"
  if (!out.date) take(/\s(?:daqui(?: a)?|em|dentro de)\s(\d+|um|uma|dois|duas|tres|três)\s(dias?|semanas?|m[eê]s(?:es)?)(?=\s)/i, m => {
    const n = ({ um: 1, uma: 1, dois: 2, duas: 2, tres: 3, 'três': 3 } as Record<string, number>)[norm(m[1])] ?? +m[1]
    const u = norm(m[2]); const x = new Date(base)
    if (u.startsWith('dia')) x.setDate(x.getDate() + n); else if (u.startsWith('sem')) x.setDate(x.getDate() + 7 * n); else { x.setDate(1); x.setMonth(x.getMonth() + n); x.setDate(Math.min(base.getDate(), new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate())) }
    out.date = iso(x)
  })
  // "sexta que vem", "na outra segunda", "semana que vem na quarta"
  if (!out.date) take(/\s(?:(?:semana que vem|pr[oó]xima semana)\s(?:na |no )?(domingo|segunda|ter[cç]a|quarta|quinta|sexta|s[aá]bado)|(?:na |no )?(?:outr[ao] )?(domingo|segunda|ter[cç]a|quarta|quinta|sexta|s[aá]bado)(?:-feira)? (?:que vem|da semana que vem|da pr[oó]xima semana))(?=\s)/i, m => {
    const wd = WEEK[norm(m[1] ?? m[2])], seg = addDays(base, ((1 - base.getDay() + 7) % 7) || 7) // próxima segunda
    out.date = iso(addDays(seg, (wd - 1 + 7) % 7))
  })
  if (!out.date) take(/\s(?:semana que vem|pr[oó]xima semana)(?=\s)/i, () => { out.date = iso(addDays(base, ((1 - base.getDay() + 7) % 7) || 7)) })
  if (!out.date) take(/\s(?:m[eê]s que vem|pr[oó]ximo m[eê]s)(?=\s)/i, () => { out.date = iso(new Date(base.getFullYear(), base.getMonth() + 1, 1, 12)) })
  if (!out.date) take(/\s(?:(?:at[eé] )?o? ?fim do m[eê]s|final do m[eê]s)(?=\s)/i, () => { out.date = iso(new Date(base.getFullYear(), base.getMonth() + 1, 0, 12)) })
  if (!out.date) take(/\s(?:(?:no |at[eé] o )?fim de semana|final de semana)(?=\s)/i, () => { out.date = iso(addDays(base, ((6 - base.getDay() + 7) % 7) || 7)) })
  // "dia 15 de janeiro", "15 de março"
  const MES: Record<string, number> = { janeiro: 0, fevereiro: 1, marco: 2, abril: 3, maio: 4, junho: 5, julho: 6, agosto: 7, setembro: 8, outubro: 9, novembro: 10, dezembro: 11 }
  if (!out.date) take(/\s(?:dia )?(\d{1,2}) de (janeiro|fevereiro|mar[cç]o|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)(?: de (\d{4}))?(?=\s)/i, m => {
    const d = dataValida(+m[1], MES[norm(m[2])], m[3] ? +m[3] : undefined, base); if (!d) return false
    out.date = iso(d)
  })
  if (!out.date) take(/\s(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?=\s)/, m => {
    const d = dataValida(+m[1], +m[2] - 1, m[3] ? +m[3] + (+m[3] < 100 ? 2000 : 0) : undefined, base); if (!d) return false
    out.date = iso(d)
  })
  if (!out.date) take(/\sdia (\d{1,2})(?=\s)/i, m => {
    const d = proximoDia(+m[1], base); if (!d) return false
    out.date = iso(d)
  })
  if (!out.date) take(/\s(?:na |no |n[ao] pr[oó]xim[ao] |pr[oó]xim[ao] |at[eé] |at[eé] [ao] )?(domingo|segunda|ter[cç]a|quarta|quinta|sexta|s[aá]bado|dom|seg|ter|qua|qui|sex|s[aá]b)(?:-feira)?(?=\s)/i, m => {
    const wd = WEEK[norm(m[1])]; let diff = (wd - base.getDay() + 7) % 7; if (diff === 0) diff = 7
    out.date = iso(addDays(base, diff))
  })

  if (meiaNoite && !out.repeat) out.date = iso(addDays(out.date ? new Date(`${out.date}T12:00`) : base, 1))

  // #projeto ou #tag
  s = s.replace(/\s#([\p{L}\w-]+)/gu, (_, t: string) => {
    const p = projects.find(p => norm(p.name).replace(/\s/g, '').startsWith(norm(t)) || norm(p.name).split(/\s+/).some(w => w === norm(t)))
    if (p && !out.projectId) out.projectId = p.id; else out.tags.push(t)
    return ' '
  })

  if (out.kind === 'task' && out.start) out.kind = 'event'
  out.title = s.replace(/\s+/g, ' ').trim()
  return out
}
