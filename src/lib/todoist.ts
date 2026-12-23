/** Importar do Todoist (CSV do projeto) e do TickTick (backup .csv), e exportar no formato CSV do Todoist. */
import type { Data, Task } from './types'

const CAB = ['Título', 'Prazo', 'Projeto', 'Status', 'Prioridade', 'Observações']

/** Todoist: TYPE,CONTENT,DESCRIPTION,PRIORITY,INDENT,AUTHOR,RESPONSIBLE,DATE,… (PRIORITY 4 = mais alta). */
export const ehTodoist = (r: string[][]) => !!r[0] && r[0][0]?.toUpperCase() === 'TYPE' && r[0].map(c => c.toUpperCase()).includes('CONTENT')
export function todoistParaLinhas(r: string[][], projeto = 'Todoist'): string[][] {
  const h = r[0].map(c => c.toUpperCase()), col = (n: string) => h.indexOf(n)
  const out = [CAB]; let secao = ''
  for (const l of r.slice(1)) {
    const tipo = (l[col('TYPE')] ?? '').toLowerCase(), txt = l[col('CONTENT')] ?? ''
    if (tipo === 'section') { secao = txt; continue }
    if (tipo !== 'task' || !txt.trim()) continue
    const p = Number(l[col('PRIORITY')]), data = (l[col('DATE')] ?? '').match(/\d{4}-\d{2}-\d{2}/)?.[0] ?? ''
    out.push([txt.replace(/^\s*\*\s*/, ''), data, projeto, 'A fazer', p >= 4 ? 'alta' : p === 1 ? 'baixa' : '', [l[col('DESCRIPTION')] ?? '', secao ? `Seção no Todoist: ${secao}` : ''].filter(Boolean).join('\n')])
  }
  return out
}

/** TickTick: algumas linhas de aviso e depois o cabeçalho com "List Name","Title",… (Priority 5 alta, 3 média, 1 baixa; Status 0 aberta). */
export const ehTickTick = (r: string[][]) => r.slice(0, 12).some(l => l.includes('List Name') && l.includes('Title'))
export function tickTickParaLinhas(r: string[][]): string[][] {
  const i = r.findIndex(l => l.includes('List Name') && l.includes('Title')), h = r[i], col = (n: string) => h.indexOf(n)
  const out = [CAB]
  for (const l of r.slice(i + 1)) {
    const t = l[col('Title')]; if (!t?.trim()) continue
    const p = Number(l[col('Priority')]), st = l[col('Status')]
    out.push([t, (l[col('Due Date')] ?? '').match(/\d{4}-\d{2}-\d{2}/)?.[0] ?? '', l[col('List Name')] || 'TickTick', st && st !== '0' ? 'Concluído' : 'A fazer', p >= 5 ? 'alta' : p === 1 ? 'baixa' : '',
      [l[col('Content')] ?? '', l[col('Tags')] ? `Etiquetas: ${l[col('Tags')]}` : ''].filter(Boolean).join('\n')])
  }
  return out
}

const q = (s: string) => /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
/** CSV no formato de importação do Todoist (um arquivo por projeto, aqui todas as tarefas abertas com seções por projeto). */
export function paraTodoistCsv(d: Data, tarefas: Task[] = d.tasks.filter(t => t.status !== 'done')): string {
  const linhas = [['TYPE', 'CONTENT', 'DESCRIPTION', 'PRIORITY', 'INDENT', 'AUTHOR', 'RESPONSIBLE', 'DATE', 'DATE_LANG', 'TIMEZONE']]
  const porProj = new Map<string, Task[]>(); for (const t of tarefas) { const k = d.projects.find(p => p.id === t.projectId)?.name ?? 'Sem projeto'; porProj.set(k, [...(porProj.get(k) ?? []), t]) }
  for (const [proj, ts] of porProj) {
    linhas.push(['section', proj, '', '', '', '', '', '', '', ''])
    for (const t of ts) linhas.push(['task', t.title, t.notes ?? '', t.priority === 'alta' ? '4' : t.priority === 'baixa' ? '1' : '2', '1', '', '', t.due ?? '', 'pt', ''])
  }
  return linhas.map(l => l.map(q).join(',')).join('\n')
}
