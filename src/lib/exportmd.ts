/** Tudo em um arquivo Markdown legível (para não ficar preso ao app): projetos, tarefas, agenda e o caderno. */
import type { Data } from './types'
import { diarioComoNotas } from './diario'
import { STATUS_LABEL } from './types'

export function tudoEmMarkdown(d: Data, agora = new Date()): string {
  const proj = (id?: string) => d.projects.find(p => p.id === id)?.name
  const linhas: string[] = [`# Kairotec · exportado em ${agora.toLocaleString('pt-BR')}`, '']
  linhas.push('## Projetos', '')
  for (const p of d.projects) linhas.push(`- **${p.name}**${p.arquivado ? ' (arquivado)' : ''}${p.desc ? ` — ${p.desc}` : ''}`)
  linhas.push('', '## Tarefas', '')
  const ts = [...d.tasks].sort((a, b) => (a.due ?? '9').localeCompare(b.due ?? '9'))
  for (const t of ts) {
    linhas.push(`- [${t.status === 'done' ? 'x' : ' '}] ${t.title}${t.due ? ` · prazo ${t.due}` : ''} · ${STATUS_LABEL[t.status]}${proj(t.projectId) ? ` · ${proj(t.projectId)}` : ''}${t.resp ? ` · 👤 ${t.resp}` : ''}`)
    for (const c of t.checklist ?? []) linhas.push(`  - [${c.done ? 'x' : ' '}] ${c.text}`)
    if (t.notes) linhas.push(...t.notes.split('\n').map(l => `  > ${l}`))
  }
  linhas.push('', '## Agenda', '')
  for (const e of [...d.events].sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start))) linhas.push(`- ${e.date} ${e.start}–${e.end} · ${e.title}${e.location ? ` · ${e.location}` : ''}`)
  linhas.push('', '## Caderno', '')
  for (const n of d.notes.filter(n => !n.trashed && !n.db)) linhas.push(`### ${n.icon ?? '📄'} ${n.title || 'Sem título'}`, '', n.body.replace(/!\[[^\]]*\]\(data:[^)]+\)/g, '[imagem]'), '')
  const dias = diarioComoNotas(d)
  if (dias.length) linhas.push('', '## Diário', '')
  for (const n of dias) linhas.push(`### ${n.title}`, '', n.body, '')
  return linhas.join('\n')
}
