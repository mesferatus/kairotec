/** "Seu ano em números": a retrospectiva do ano, em markdown (vira PDF pelo printMd). */
import type { Data } from './types'
import { bestStreak } from './wellbeing'

export function anoEmNumeros(d: Data, ano = new Date().getFullYear()): string {
  const a = String(ano), noAno = (s?: string) => !!s && s.startsWith(a)
  const feitas = d.tasks.filter(t => t.status === 'done' && noAno(t.doneAt))
  const comPrazo = feitas.filter(t => t.due), noPrazo = comPrazo.filter(t => t.doneAt!.slice(0, 10) <= t.due!)
  let focoH = 0; const focoMes = Array(12).fill(0) as number[]
  for (const t of d.tasks) for (const l of t.timeLog ?? []) if (noAno(l.start)) { const h = (Date.parse(l.end) - Date.parse(l.start)) / 36e5; if (h > 0) { focoH += h; focoMes[+l.start.slice(5, 7) - 1] += h } }
  const porMes = Array(12).fill(0) as number[]; for (const t of feitas) porMes[+t.doneAt!.slice(5, 7) - 1]++
  const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
  const melhorMes = porMes.indexOf(Math.max(...porMes))
  const proj = new Map<string, number>(); for (const t of feitas) if (t.projectId) proj.set(t.projectId, (proj.get(t.projectId) ?? 0) + 1)
  const top = [...proj].sort((x, y) => y[1] - x[1]).slice(0, 3).map(([id, n]) => `${d.projects.find(p => p.id === id)?.name ?? 'Projeto'} (${n})`)
  const eventos = d.events.filter(e => noAno(e.date)).length
  const notas = d.notes.filter(n => !n.trashed && noAno(n.updatedAt)).length
  const humor = (d.diario ?? []).filter(x => noAno(x.date)), humorMed = humor.length ? humor.reduce((s, x) => s + x.mood, 0) / humor.length : 0
  const habMelhor = (d.habitos ?? []).map(h => ({ h, s: bestStreak(h.days.filter(noAno)) })).sort((x, y) => y.s - x.s)[0]
  const barra = (n: number, mx: number) => '█'.repeat(Math.round(n / Math.max(1, mx) * 20)) || '·'
  return [
    `# 🎉 Seu ${ano} em números`, '',
    `| | |`, `|---|---|`,
    `| ✅ Tarefas concluídas | **${feitas.length}** |`,
    `| 🎯 No prazo | **${comPrazo.length ? Math.round(noPrazo.length / comPrazo.length * 100) : 0}%** (${noPrazo.length} de ${comPrazo.length}) |`,
    `| ⏱️ Horas de foco | **${Math.round(focoH)}h** |`,
    `| 📅 Compromissos na agenda | **${eventos}** |`,
    `| 📝 Páginas escritas ou editadas | **${notas}** |`,
    ...(habMelhor?.s ? [`| 🔥 Maior sequência de hábito | **${habMelhor.s} dias** de ${habMelhor.h.icon} ${habMelhor.h.name} |`] : []),
    ...(humor.length ? [`| 💛 Humor médio | **${humorMed.toFixed(1)} de 5** (${humor.length} registros) |`] : []),
    '', '## Mês a mês', '', '```',
    ...MES.map((m, i) => `${m}  ${barra(porMes[i], Math.max(...porMes)).padEnd(20)}  ${porMes[i]} entregas · ${Math.round(focoMes[i])}h foco`), '```', '',
    ...(feitas.length ? [`**Seu melhor mês foi ${MES[melhorMes]}**, com ${porMes[melhorMes]} entregas.`, ''] : []),
    ...(top.length ? ['## Projetos que mais andaram', ...top.map(x => `- ${x}`), ''] : []),
    '_Feito pela Kai com carinho. Que o próximo ano seja ainda melhor!_ 💛',
  ].join('\n')
}
