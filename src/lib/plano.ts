/*
 * Planejamento inteligente: semana distribuída pela Kai, risco de atraso por projeto,
 * relatório semanal e o "jeito" de escrever do usuário (para a Kai imitar).
 */
import type { Data, Task } from './types'
import type { Action } from './ai'
import { addDays, daysBetween, fmt, iso, pad, startOfWeek, toMin, WD } from './date'
import { eventsOn } from './recur'
import { estimateBias } from './projetos'
import { lateForecast, predictHours } from './kaiplus'

const PRIO: Record<string, number> = { alta: 0, high: 0, media: 1, medium: 1, baixa: 2, low: 2 }
const hm = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`
const isWork = (d: Date) => d.getDay() !== 0 && d.getDay() !== 6

/** Horas que a tarefa deve levar de verdade (estimativa × seu desvio costumeiro). */
function realHours(d: Data, t: Task, bias = estimateBias(d) ?? 1) {
  const base = t.estimate || predictHours(d, t.title)?.horas || 1
  const feitas = (t.timeLog ?? []).reduce((a, l) => a + (Date.parse(l.end) - Date.parse(l.start)) / 36e5, 0)
  return Math.max(.5, Math.round((base * Math.min(3, Math.max(.5, bias)) - feitas) * 2) / 2)
}

/** Janelas livres de um dia útil (9–12, 13–18) descontando compromissos. */
export function freeSlots(d: Data, ds: string, fromMin = 0): [number, number][] {
  const busy = eventsOn(d.events, ds).map(e => [toMin(e.start), toMin(e.end)] as [number, number]).sort((a, b) => a[0] - b[0])
  const out: [number, number][] = []
  for (const [a0, b] of [[9 * 60, 12 * 60], [13 * 60, 18 * 60]] as [number, number][]) {
    let a = Math.max(a0, fromMin)
    for (const [s, e] of busy) { if (e <= a || s >= b) continue; if (s > a) out.push([a, s]); a = Math.max(a, e) }
    if (b - a >= 30) out.push([a, b])
  }
  return out.filter(([a, b]) => b - a >= 30)
}

export interface WeekPlan { acoes: Action[]; dias: { ds: string; itens: string[]; horas: number }[]; sobra: Task[]; bias: number; /** por que algo foi para outro dia ("terça está cheia, X foi para quarta") */ conflitos?: string[] }

/** Distribui as tarefas abertas pelos próximos 5 dias úteis, respeitando prazos, prioridade e a agenda. */
export function planWeek(d: Data, now = new Date()): WeekPlan {
  const hoje = iso(now), bias = estimateBias(d) ?? 1
  const fila = d.tasks.filter(t => t.status !== 'done').sort((a, b) => {
    const la = a.due && a.due < hoje ? 0 : 1, lb = b.due && b.due < hoje ? 0 : 1
    return la - lb || (a.due ?? '9999').localeCompare(b.due ?? '9999') || (PRIO[a.priority] ?? 1) - (PRIO[b.priority] ?? 1)
  }).slice(0, 25)
  const dias: WeekPlan['dias'] = []
  let x = new Date(now)
  if (now.getHours() >= 17) x = addDays(x, 1)
  while (dias.length < 5) { if (isWork(x)) { const ds = iso(x); dias.push({ ds, itens: [], horas: 0 }) } x = addDays(x, 1) }
  const slots = new Map(dias.map(dd => [dd.ds, freeSlots(d, dd.ds, dd.ds === hoje ? now.getHours() * 60 + now.getMinutes() + 15 : 0)]))
  const acoes: Action[] = [], sobra: Task[] = []
  const conflitos: string[] = [], nomeDia = (ds: string) => ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'][new Date(ds + 'T12:00').getDay()]
  const reuniao = (ds: string) => eventsOn(d.events, ds).reduce((s, e) => s + Math.max(0, Math.min(18 * 60, toMin(e.end)) - Math.max(9 * 60, toMin(e.start))), 0) / 60
  for (const dd of dias) { const h = reuniao(dd.ds); if (h >= 4) conflitos.push(`${nomeDia(dd.ds)[0].toUpperCase() + nomeDia(dd.ds).slice(1)} tem ${Math.round(h * 10) / 10}h de reunião, então deixei pouco trabalho nela.`) }
  for (const t of fila) {
    let falta = realHours(d, t, bias) * 60, cheio: string | undefined, colocou = false
    for (const dd of dias) {
      if (falta <= 0) break
      if (t.due && dd.ds > t.due && t.due >= hoje) break // não planeja depois do prazo
      const ss = slots.get(dd.ds)!
      if (!colocou && (!ss.length || dd.horas >= 6) && !cheio && (!t.due || t.due <= dd.ds || dd.ds === dias[0].ds)) cheio = dd.ds
      if (!colocou && cheio && cheio !== dd.ds && ss.length && dd.horas < 6 && conflitos.length < 6) conflitos.push(`${nomeDia(cheio)[0].toUpperCase() + nomeDia(cheio).slice(1)} já estava cheia, então “${t.title}” foi para ${nomeDia(dd.ds)}.`)
      if (ss.length && dd.horas < 6) colocou = true
      while (falta > 0 && ss.length && dd.horas < 6) {
        const [a, b] = ss[0], dur = Math.min(falta, b - a, 180, (6 - dd.horas) * 60)
        if (dur < 30) { ss.shift(); continue }
        acoes.push({ tipo: 'criar_evento', titulo: `Foco: ${t.title}`, data: dd.ds, inicio: hm(a), fim: hm(a + dur) })
        dd.itens.push(`${hm(a)} ${t.title}`); dd.horas += dur / 60; falta -= dur
        if (a + dur >= b - 15) ss.shift(); else ss[0] = [a + dur + 15, b]
      }
    }
    if (falta > 0) sobra.push(t)
  }
  return { acoes, dias, sobra, bias, conflitos }
}

export function planText(p: WeekPlan): string {
  if (!p.acoes.length) return 'Não achei tarefas abertas (ou horários livres) para planejar.'
  const linhas = p.dias.filter(d => d.itens.length).map(d => `• ${WD[new Date(d.ds + 'T12:00').getDay()]} ${fmt(d.ds)} (${Math.round(d.horas * 10) / 10}h): ${d.itens.slice(0, 4).join(', ')}${d.itens.length > 4 ? '…' : ''}`)
  return `Montei sua semana 🗓️${p.bias !== 1 ? ` (já contei que você costuma levar ${p.bias}× o estimado)` : ''}:\n${linhas.join('\n')}${p.conflitos?.length ? `\n\n🧩 ${p.conflitos.slice(0, 4).join('\n🧩 ')}` : ''}${p.sobra.length ? `\n\n⚠ Não coube: ${p.sobra.slice(0, 4).map(t => t.title).join(', ')}. Talvez renegociar o prazo.` : ''}`
}

type Nivel = 'ok' | 'atencao' | 'risco'
export interface ProjRisk { id: string; nome: string; cor: string; restante: number; prazo?: string; dias: number; atrasadas: number; nivel: Nivel; motivo: string }

/** Risco de atraso de cada projeto: horas que faltam × ritmo de entrega até o prazo final. */
export function projectRisk(d: Data, now = new Date()): ProjRisk[] {
  const hoje = iso(now), bias = estimateBias(d) ?? 1, ritmo = lateForecast(d, now).ritmo
  const out: ProjRisk[] = []
  for (const p of d.projects) {
    const abertas = d.tasks.filter(t => t.projectId === p.id && t.status !== 'done')
    if (!abertas.length) continue
    const restante = Math.round(abertas.reduce((s, t) => s + realHours(d, t, bias), 0) * 10) / 10
    const prazos = [...abertas.map(t => t.due), ...(p.milestones ?? []).filter(m => !m.done).map(m => m.date)].filter((x): x is string => !!x && x >= hoje).sort()
    const prazo = prazos[prazos.length - 1], atrasadas = abertas.filter(t => t.due && t.due < hoje).length
    let uteis = 0
    if (prazo) for (let x = new Date(now); iso(x) <= prazo; x = addDays(x, 1)) if (isWork(x)) uteis++
    // um projeto disputa o seu tempo com os outros: considera metade do ritmo
    const cap = uteis * ritmo * .5
    const nivel: Nivel = atrasadas >= 2 || (prazo && restante > cap * 1.2) ? 'risco' : atrasadas || (prazo && restante > cap * .8) ? 'atencao' : 'ok'
    const motivo = atrasadas ? `${atrasadas} atrasada${atrasadas > 1 ? 's' : ''}` : prazo ? `~${restante}h para ${uteis} dia${uteis !== 1 ? 's' : ''} úte${uteis !== 1 ? 'is' : 'il'}` : `~${restante}h sem prazo`
    out.push({ id: p.id, nome: p.name, cor: p.color, restante, prazo, dias: prazo ? daysBetween(hoje, prazo) : 0, atrasadas, nivel, motivo })
  }
  const ord = { risco: 0, atencao: 1, ok: 2 }
  return out.sort((a, b) => ord[a.nivel] - ord[b.nivel] || b.restante - a.restante)
}

/** Relatório da semana (markdown): feito, horas, próximos passos e riscos. */
export function weeklyReport(d: Data, now = new Date()) {
  const ws = startOfWeek(now, d.settings.weekStart ?? 1), de = iso(ws), ate = iso(addDays(ws, 6)), hoje = iso(now)
  const feitas = d.tasks.filter(t => t.doneAt && t.doneAt.slice(0, 10) >= de && t.doneAt.slice(0, 10) <= ate)
  const horas = d.tasks.reduce((s, t) => s + (t.timeLog ?? []).filter(l => l.start.slice(0, 10) >= de && l.start.slice(0, 10) <= ate).reduce((a, l) => a + (Date.parse(l.end) - Date.parse(l.start)) / 36e5, 0), 0)
  const prox = d.tasks.filter(t => t.status !== 'done' && t.due && t.due > ate && t.due <= iso(addDays(ws, 13))).sort((a, b) => a.due!.localeCompare(b.due!))
  const atras = d.tasks.filter(t => t.status !== 'done' && t.due && t.due < hoje)
  const riscos = projectRisk(d, now).filter(r => r.nivel !== 'ok')
  const proj = (t: Task) => d.projects.find(p => p.id === t.projectId)?.name
  const reunioes = Array.from({ length: 7 }, (_, i) => eventsOn(d.events, iso(addDays(ws, i))).length).reduce((a, b) => a + b, 0)
  const title = `Relatório semanal · ${fmt(de)} a ${fmt(ate)}`
  const body = [`# ${title}`, '',
    `| Entregas | Horas registradas | Compromissos | Atrasadas |`, `|---|---|---|---|`, `| ${feitas.length} | ${Math.round(horas * 10) / 10}h | ${reunioes} | ${atras.length} |`, '',
    '## ✓ Concluído', ...(feitas.length ? feitas.map(t => `- ${t.title}${proj(t) ? ` — *${proj(t)}*` : ''}`) : ['- Nada concluído nesta semana']), '',
    '## → Próxima semana', ...(prox.length ? prox.slice(0, 12).map(t => `- ${t.title} — ${fmt(t.due)}`) : ['- Sem prazos marcados']), '',
    '## ⚠ Riscos e atrasos', ...(atras.length || riscos.length ? [...atras.slice(0, 8).map(t => `- ${t.title} (venceu ${fmt(t.due)})`), ...riscos.map(r => `- Projeto **${r.nome}**: ${r.nivel === 'risco' ? 'em risco' : 'atenção'} — ${r.motivo}`)] : ['- Tudo sob controle 👍']),
  ].join('\n')
  return { title, body, feitas: feitas.length, horas }
}

/** Texto simples (sem markdown) para colar em e-mail/Teams. */
export const plainReport = (md: string) => md.replace(/^#+\s*/gm, '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/\*(.+?)\*/g, '$1').split('\n').filter(l => !/^\|[-|\s]+\|$/.test(l)).map(l => l.startsWith('|') ? l.slice(1, -1).split('|').map(s => s.trim()).join(' · ') : l).join('\n')

/** Aprende o jeito como você escreve para a Kai responder parecido. */
export function styleProfile(msgs: string[]) {
  const xs = msgs.map(s => s.trim()).filter(Boolean).slice(-60)
  if (xs.length < 5) return null
  const media = xs.reduce((a, s) => a + s.split(/\s+/).length, 0) / xs.length
  const emoji = xs.filter(s => /\p{Extended_Pictographic}/u.test(s)).length / xs.length
  const giria = xs.filter(s => /\b(vc|pq|tb|tbm|blz|pra|ta|to|né|ne|mds|kkk+|rs)\b/i.test(s)).length / xs.length
  const formal = xs.filter(s => /\b(por gentileza|por favor|poderia|gostaria|prezad)/i.test(s)).length / xs.length
  return { curto: media < 7, emoji: emoji > .2, informal: giria > .25 && formal < .15, formal: formal > .2, media: Math.round(media) }
}

export function styleHint(p: ReturnType<typeof styleProfile>): string {
  if (!p) return ''
  return [p.curto ? 'A pessoa escreve curto: responda curto e direto.' : '', p.informal ? 'Ela é informal: pode usar linguagem leve do dia a dia.' : '', p.formal ? 'Ela é educada e formal: mantenha um tom cordial.' : '', p.emoji ? 'Ela usa emojis: pode usar 1–2.' : 'Ela quase não usa emoji: evite.'].filter(Boolean).join(' ')
}
