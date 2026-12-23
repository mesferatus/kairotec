import type { insights } from './insights'

type R = ReturnType<typeof insights>

/** A Kai explica cada gráfico dos Insights numa frase só, em linguagem simples. */
export function explicaRitmo(r: R): string {
  const w = r.weeks; if (!w.some(x => x.done || x.hours)) return 'Ainda não há entregas nem foco no período para eu comparar.'
  const ult = w[w.length - 1], ant = w[w.length - 2], media = w.slice(0, -1).reduce((s, x) => s + x.done, 0) / Math.max(1, w.length - 1)
  const atrasos = w.reduce((s, x) => s + x.late, 0)
  const tend = ult.done > media * 1.2 ? 'acima da sua média' : ult.done < media * .8 ? 'abaixo da sua média' : 'na sua média'
  return `Esta semana você entregou ${ult.done} (${tend} de ${Math.round(media * 10) / 10})${ant ? `, contra ${ant.done} na anterior` : ''}${atrasos ? `; ${atrasos} saíram com atraso no período` : ', sem atrasos no período'}.`
}

export function explicaProjetos(r: R): string {
  const ps = r.byProject; if (!ps.length) return 'Nenhum projeto teve horas ou entregas no período.'
  const top = [...ps].sort((a, b) => b.hours - a.hours)[0], tot = ps.reduce((s, p) => s + p.hours, 0)
  const pior = ps.filter(p => p.onTime !== null).sort((a, b) => a.onTime! - b.onTime!)[0]
  return `${top.name} levou ${tot ? Math.round(top.hours / tot * 100) : 0}% do seu tempo${pior && pior.onTime! < 80 ? `; ${pior.name} é o que mais escorrega no prazo (${pior.onTime}% em dia)` : ''}.`
}

export function explicaDias(r: R, heat?: number[][], faixas?: string[]): string {
  const best = r.weekday.reduce((a, b) => b.n > a.n ? b : a, r.weekday[0]), pior = r.weekday.filter(x => x.n).reduce((a, b) => b.n < a.n ? b : a, best)
  if (!best.n) return 'Ainda não há entregas suficientes para achar seu melhor dia.'
  let hora = ''
  if (heat && faixas) { let m = 0, fi = -1; heat.forEach(l => l.forEach((n, i) => { if (n > m) { m = n; fi = i } })); if (fi >= 0) hora = `, com pico por volta das ${faixas[fi].replace('+', '')}` }
  return `Você entrega mais na ${best.day.toLowerCase()}${hora}${pior.day !== best.day ? `; ${pior.day.toLowerCase()} é o dia mais fraco, bom para tarefas leves` : ''}.`
}
