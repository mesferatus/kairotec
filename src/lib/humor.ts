/** Humor × produtividade (tela Bem-estar). */
import type { Data } from './types'
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Humor × entregas por dia no mês (para o gráfico). */
export function moodVsDone(d: Data, days = 30, now = new Date()): { date: string; mood?: number; done: number }[] {
  return Array.from({ length: days }, (_, i) => {
    const x = new Date(now); x.setDate(x.getDate() - (days - 1 - i)); const ds = iso(x)
    return { date: ds, mood: d.diario?.find(e => e.date === ds)?.mood, done: d.tasks.filter(t => t.doneAt?.startsWith(ds)).length }
  })
}

/** Correlação simples (−1 a 1) entre humor e entregas. */
export function correl(rows: { mood?: number; done: number }[]): number | null {
  const r = rows.filter(x => x.mood !== undefined) as { mood: number; done: number }[]
  if (r.length < 5) return null
  const mx = r.reduce((a, b) => a + b.mood, 0) / r.length, my = r.reduce((a, b) => a + b.done, 0) / r.length
  let n = 0, dx = 0, dy = 0
  for (const x of r) { n += (x.mood - mx) * (x.done - my); dx += (x.mood - mx) ** 2; dy += (x.done - my) ** 2 }
  return dx && dy ? n / Math.sqrt(dx * dy) : 0
}
