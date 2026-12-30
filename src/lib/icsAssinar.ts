/*
 * Calendário por link (.ics) para assinar no celular ou no Outlook (só leitura).
 * O arquivo fica num Gist secreto da sua conta (o mesmo GitHub da sincronização) e é atualizado sozinho.
 */
import { iso } from './date'
import type { Data, CalEvent } from './types'
import { gh, syncConnected } from './cloudsync'

const K = 'kairotec:ics-gist', ARQ = 'kairotec-agenda.ics'
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
const dt = (date: string, hm: string) => `${date.replace(/-/g, '')}T${hm.replace(':', '')}00`
const RR: Partial<Record<NonNullable<CalEvent['repeat']>, string>> = { diaria: 'FREQ=DAILY', semanal: 'FREQ=WEEKLY', mensal: 'FREQ=MONTHLY', anual: 'FREQ=YEARLY', quinzenal: 'FREQ=WEEKLY;INTERVAL=2', cada_n_semanas: 'FREQ=WEEKLY' }

export function gerarIcs(d: Data, agora = new Date()): string {
  const desde = new Date(agora); desde.setMonth(desde.getMonth() - 2); const corte = iso(desde)
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kairotec//Agenda//PT', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Kairotec', 'X-WR-TIMEZONE:America/Sao_Paulo', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H']
  const st = agora.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z'
  for (const e of d.events) {
    if (!e.repeat && e.date < corte) continue
    L.push('BEGIN:VEVENT', `UID:${e.id}@kairotec`, `DTSTAMP:${st}`)
    if (e.ateDia) { const fim = new Date((!e.repeat && e.ateDia > e.date ? e.ateDia : e.date) + 'T12:00'); fim.setDate(fim.getDate() + 1); L.push(`DTSTART;VALUE=DATE:${e.date.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${fim.toISOString().slice(0, 10).replace(/-/g, '')}`) }
    else L.push(`DTSTART;TZID=America/Sao_Paulo:${dt(e.date, e.start)}`, `DTEND;TZID=America/Sao_Paulo:${dt(e.date, e.end || e.start)}`)
    L.push(`SUMMARY:${esc(e.title)}`)
    if (e.location) L.push(`LOCATION:${esc(e.location)}`)
    const r = e.repeat ? RR[e.repeat] : undefined
    // dias 29 a 31: nos meses mais curtos vale o último dia (igual ao app)
    const dia = +e.date.slice(8), curto = e.repeat === 'mensal' && dia > 28 ? `;BYMONTHDAY=${[28, 29, 30, 31].filter(n => n <= dia).join(',')};BYSETPOS=-1` : ''
    if (r) L.push(`RRULE:${r}${curto}${e.repeat === 'cada_n_semanas' && e.repeatN ? `;INTERVAL=${e.repeatN}` : ''}`)
    for (const x of e.excecoes ?? []) L.push(`EXDATE;TZID=America/Sao_Paulo:${dt(x, e.start)}`)
    L.push('END:VEVENT')
  }
  // prazos das tarefas abertas como eventos de dia inteiro
  for (const t of d.tasks) if (t.due && t.status !== 'done' && t.due >= corte) {
    const fim = new Date(t.due + 'T12:00'); fim.setDate(fim.getDate() + 1)
    L.push('BEGIN:VEVENT', `UID:t-${t.id}@kairotec`, `DTSTAMP:${st}`, `DTSTART;VALUE=DATE:${t.due.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${fim.toISOString().slice(0, 10).replace(/-/g, '')}`, `SUMMARY:${esc('☐ ' + t.title)}`, 'TRANSP:TRANSPARENT', 'END:VEVENT')
  }
  L.push('END:VCALENDAR')
  return L.map(l => l.length > 74 ? l.match(/.{1,74}/g)!.join('\r\n ') : l).join('\r\n')
}

/** Cria ou atualiza o Gist e devolve o link fixo para assinar. */
export async function publicarIcs(d: Data): Promise<string | null> {
  if (!syncConnected()) return null
  const id = localStorage.getItem(K), conteudo = gerarIcs(d)
  if (id) { const g = await gh(`/gists/${id}`, { method: 'PATCH', body: JSON.stringify({ files: { [ARQ]: { content: conteudo } } }) }) as { owner: { login: string } }; return linkIcs(g.owner.login, id) }
  const g = await gh('/gists', { method: 'POST', body: JSON.stringify({ description: 'Kairotec · agenda para assinar', public: false, files: { [ARQ]: { content: conteudo } } }) }) as { id: string; owner: { login: string } }
  localStorage.setItem(K, g.id); return linkIcs(g.owner.login, g.id)
}
export const icsLigado = () => !!localStorage.getItem(K)
export const linkIcs = (dono: string, id: string) => `https://gist.githubusercontent.com/${dono}/${id}/raw/${ARQ}`
export function pararIcs() { const id = localStorage.getItem(K); localStorage.removeItem(K); if (id) void gh(`/gists/${id}`, { method: 'DELETE' }).catch(() => {}) }
