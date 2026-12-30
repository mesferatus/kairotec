import { iso } from './date'
import type { Data } from './types'
import { monthKey, monthlyReport } from './monthly'

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const inline = (s: string) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>')

/** Markdown simples → HTML (títulos, listas, citações, tabelas, parágrafos). */
export function mdToHtml(md: string): string {
  const out: string[] = []; let list = false, table = false
  const close = () => { if (list) { out.push('</ul>'); list = false } if (table) { out.push('</table>'); table = false } }
  for (const raw of md.split('\n')) {
    const l = raw.trimEnd()
    let m: RegExpExecArray | null
    if ((m = /^(#{1,4})\s+(.*)/.exec(l))) { close(); out.push(`<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`) }
    else if ((m = /^\s*[-*]\s+(?:\[( |x)\]\s+)?(.*)/.exec(l))) { if (table) close(); if (!list) { out.push('<ul>'); list = true } out.push(`<li>${m[1] ? (m[1] === 'x' ? '☑ ' : '☐ ') : ''}${inline(m[2])}</li>`) }
    else if (/^\|.*\|$/.test(l)) { if (list) close(); if (/^\|[\s:|-]+\|$/.test(l)) continue; if (!table) { out.push('<table>'); table = true } out.push('<tr>' + l.slice(1, -1).split('|').map(c => `<td>${inline(c.trim())}</td>`).join('') + '</tr>') }
    else if ((m = /^>\s?(.*)/.exec(l))) { close(); out.push(`<blockquote>${inline(m[1])}</blockquote>`) }
    else if (!l.trim()) close()
    else { close(); out.push(`<p>${inline(l)}</p>`) }
  }
  close(); return out.join('\n')
}

/** Abre qualquer markdown pronto para salvar em PDF. */
export function printMd(title: string, md: string) { printHtml(title, mdToHtml(md)) }

/** Abre o relatório do mês pronto para salvar em PDF (janela de impressão). */
export function printMonthReport(d: Data, key = monthKey(new Date())) {
  const r = monthlyReport(d, key)
  printHtml(r.title, r.empty ? `<h1>${esc(r.title)}</h1><p>Ainda não há entregas neste mês.</p>` : mdToHtml(r.body))
}

function printHtml(title: string, inner: string) {
  const html = `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>${esc(title)}</title>
<style>body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#222;max-width:760px;margin:32px auto;padding:0 20px;line-height:1.55}
h1{font-size:26px;border-bottom:3px solid #e6a87c;padding-bottom:8px}h2{font-size:18px;margin-top:26px;color:#6b4a2f}
table{border-collapse:collapse;width:100%;margin:10px 0}td{border:1px solid #ddd;padding:6px 10px;font-size:14px}tr:first-child td{font-weight:700;background:#faf3ec}
blockquote{margin:10px 0;padding:8px 14px;background:#faf3ec;border-left:4px solid #e6a87c;border-radius:6px}
footer{margin-top:40px;font-size:12px;color:#888}@page{margin:18mm}</style>
${inner}
<footer>Gerado pelo Kairotec em ${new Date().toLocaleString('pt-BR')}</footer></html>`
  const f = document.createElement('iframe')
  f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'
  document.body.appendChild(f)
  const w = f.contentWindow!; w.document.open(); w.document.write(html); w.document.close()
  setTimeout(() => { w.focus(); w.print(); setTimeout(() => f.remove(), 1000) }, 250)
}

const STATUS_PT: Record<string, string> = { backlog: 'Backlog', todo: 'A fazer', doing: 'Em andamento', review: 'Revisão', done: 'Concluídas' }
const dm = (s?: string) => s ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : ''

/** Lista de tarefas numa folha bonita: agrupada por coluna, com caixinhas para marcar no papel. */
export function printTarefas(d: Data, tasks: Data['tasks'], titulo = 'Minhas entregas') {
  const pj = (id?: string) => d.projects.find(p => p.id === id)?.name ?? ''
  const md = [`# ${titulo}`, '']
  for (const s of ['doing', 'todo', 'review', 'backlog', 'done']) {
    const l = tasks.filter(t => t.status === s).sort((a, b) => (a.due ?? '9').localeCompare(b.due ?? '9'))
    if (!l.length) continue
    md.push(`## ${STATUS_PT[s]} (${l.length})`, '', '| | Tarefa | Projeto | Prazo | Quem |', '|---|---|---|---|---|')
    for (const t of l) md.push(`| ${s === 'done' ? '☑' : '☐'} | ${t.title.replace(/\|/g, '/')} | ${pj(t.projectId)} | ${dm(t.due)} | ${t.resp ?? ''} |`)
    md.push('')
  }
  printMd(titulo, md.join('\n'))
}

/** A semana numa folha: um bloco por dia com os compromissos e as entregas que vencem. */
export function printSemana(d: Data, inicio: Date, eventsOn: (evs: Data['events'], ds: string) => Data['events']) {
  const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
  const iso = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
  const fim = new Date(inicio); fim.setDate(fim.getDate() + 6)
  const titulo = `Semana de ${dm(iso(inicio))} a ${dm(iso(fim))}`
  const md = [`# ${titulo}`, '']
  for (let i = 0; i < 7; i++) {
    const x = new Date(inicio); x.setDate(x.getDate() + i); const ds = iso(x)
    const evs = eventsOn(d.events, ds).sort((a, b) => a.start.localeCompare(b.start)), tks = d.tasks.filter(t => t.due === ds && t.status !== 'done')
    md.push(`## ${DIAS[x.getDay()]}, ${dm(ds)}`, '')
    if (!evs.length && !tks.length) md.push('Livre', '')
    for (const e of evs) md.push(`- **${e.start}–${e.end}** ${e.title}`)
    for (const t of tks) md.push(`- [ ] ${t.title}`)
    md.push('')
  }
  printMd(titulo, md.join('\n'))
}

/** Relatório do projeto numa página: andamento, fases, marcos, atrasos e próximos passos. */
export function relatorioProjeto(d: Data, p: Data['projects'][number], hoje = new Date()): string {
  const h = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`
  const ts = d.tasks.filter(t => t.projectId === p.id), feitas = ts.filter(t => t.status === 'done'), abertas = ts.filter(t => t.status !== 'done')
  const atrasadas = abertas.filter(t => t.due && t.due < h), pct = ts.length ? Math.round(feitas.length / ts.length * 100) : 0
  const semana = new Date(hoje); semana.setDate(semana.getDate() - 7); const s7 = iso(semana)
  const md = [`# ${p.name}`, '', `**Andamento:** ${pct}% · ${feitas.length} de ${ts.length} entregas concluídas${atrasadas.length ? ` · ⚠️ ${atrasadas.length} atrasada(s)` : ' · nada atrasado'}`, '']
  if (p.desc) md.push(`> ${p.desc.replace(/\n+/g, ' ')}`, '')
  if (p.fases?.length) {
    md.push('## Fases', '', '| Fase | Feitas | Andamento |', '|---|---|---|')
    for (const f of p.fases) { const tf = ts.filter(t => t.fase === f.id), fd = tf.filter(t => t.status === 'done').length; md.push(`| ${f.nome} | ${fd}/${tf.length} | ${tf.length ? Math.round(fd / tf.length * 100) : 0}% |`) }
    md.push('')
  }
  if (p.milestones?.length) { md.push('## Marcos', ''); for (const m of [...p.milestones].sort((a, b) => (a.date ?? '9').localeCompare(b.date ?? '9'))) md.push(`- ${m.done ? '☑' : m.date && m.date < h ? '⚠️' : '☐'} ${m.title}${m.date ? ` · ${dm(m.date)}` : ''}`); md.push('') }
  const recentes = feitas.filter(t => (t.doneAt ?? '').slice(0, 10) >= s7)
  if (recentes.length) { md.push('## Entregue nos últimos 7 dias', ''); recentes.forEach(t => md.push(`- ${t.title}`)); md.push('') }
  if (atrasadas.length) { md.push('## Atrasadas', ''); atrasadas.forEach(t => md.push(`- **${t.title}** · prazo ${dm(t.due)}${t.esperando ? ` · esperando ${t.esperando.quem}` : ''}`)); md.push('') }
  const prox = abertas.filter(t => !t.due || t.due >= h).sort((a, b) => (a.due ?? '9').localeCompare(b.due ?? '9')).slice(0, 8)
  if (prox.length) { md.push('## Próximos passos', ''); prox.forEach(t => md.push(`- ${t.title}${t.due ? ` · ${dm(t.due)}` : ''}${t.resp ? ` · ${t.resp}` : ''}`)); md.push('') }
  const esperando = abertas.filter(t => t.esperando)
  if (esperando.length) { md.push('## Dependendo de outras pessoas', ''); esperando.forEach(t => md.push(`- ${t.title} · ${t.esperando!.quem} (desde ${dm(t.esperando!.desde)})`)); md.push('') }
  return md.join('\n')
}
export const printProjeto = (d: Data, p: Data['projects'][number]) => printMd(`Relatório · ${p.name}`, relatorioProjeto(d, p))
