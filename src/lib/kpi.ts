/** Indicadores (KPIs): status, alertas, variação e anomalias. */
import { guessCol } from './formulas'
import type { Kpi } from './types'

export function kpiAlert(k: { nome: string; meta?: number; maiorMelhor?: boolean; unidade?: string }, v: number): string | null {
  if (k.meta === undefined) return null
  const ruim = (k.maiorMelhor ?? true) ? v < k.meta : v > k.meta
  return ruim ? `⚠️ ${k.nome} está ${(k.maiorMelhor ?? true) ? 'abaixo' : 'acima'} da meta: ${v}${k.unidade ?? ''} (meta ${k.meta}${k.unidade ?? ''})` : null
}

/* ---------- comparação de períodos ---------- */

export const pctDelta = (a: number | null, b: number | null) => a === null || b === null || b === 0 ? null : Math.round(((a - b) / Math.abs(b)) * 100)

/* ---------- quanto você costuma errar a estimativa (real ÷ estimado) ---------- */

export function kpiAnomaly(pontos: { v: number }[], v: number): string | null {
  const xs = pontos.map(p => p.v); if (xs.length < 6) return null
  const m = xs.reduce((a, b) => a + b, 0) / xs.length, sd = Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length)
  if (!sd) return null
  const z = (v - m) / sd
  return Math.abs(z) >= 2.5 ? `${z > 0 ? 'bem acima' : 'bem abaixo'} do normal (média ${Math.round(m * 10) / 10})` : null
}

/** Situação de um indicador: último valor, variação e se bate a meta. */
export function kpiStatus(k: Kpi) {
  const p = [...k.pontos].sort((a, b) => a.date.localeCompare(b.date))
  const last = p[p.length - 1], prev = p[p.length - 2]
  const delta = last && prev ? last.v - prev.v : undefined
  const bom = k.meta === undefined || !last ? undefined : (k.maiorMelhor ?? true) ? last.v >= k.meta : last.v <= k.meta
  return { last, delta, bom, serie: p }
}

/* ---------- fórmulas nos bancos de dados ---------- */

/** Lê linhas de indicadores de uma planilha: colunas Data, Indicador, Valor (ou uma coluna por indicador). */
export function kpiRows(rows: string[][]): { nome: string; date: string; v: number }[] {
  if (rows.length < 2) return []
  const h = rows[0].map(x => x.toLowerCase())
  const di = h.findIndex(x => /data|dia|date|m[eê]s/.test(x)); if (di < 0) return []
  const date = (v: string) => (guessCol([v]).type === 'date' ? guessCol([v]).conv(v) : undefined) as string | undefined
  const num = (v: string) => Number(v.replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.').replace(/[R$%\s]/g, ''))
  const ni = h.findIndex(x => /indicador|kpi|nome|m[eé]trica/.test(x)), vi = h.findIndex(x => /^valor|value|resultado/.test(x))
  const out: { nome: string; date: string; v: number }[] = []
  for (const r of rows.slice(1)) {
    const d = date(r[di] ?? ''); if (!d) continue
    if (ni >= 0 && vi >= 0) { const v = num(r[vi] ?? ''); if (r[ni] && !isNaN(v)) out.push({ nome: r[ni], date: d, v }) }
    else rows[0].forEach((name, c) => { if (c === di || !name) return; const v = num(r[c] ?? ''); if (r[c] && !isNaN(v)) out.push({ nome: name, date: d, v }) })
  }
  return out
}
