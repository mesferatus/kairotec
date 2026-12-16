/** Bancos de dados: fórmulas, leitura de CSV e tipo de coluna. */
import type { Note, Prop } from './types'

/** Avalia uma fórmula tipo `Horas * Valor` ou `prop("Horas") + 2` (só números, + − × ÷, parênteses e funções simples). */
export function evalFormula(expr: string, row: Note, props: Prop[]): number | string | undefined {
  if (!expr.trim()) return undefined
  const byName = (n: string) => props.find(p => p.name.toLowerCase() === n.trim().toLowerCase())
  const valOf = (n: string): number => {
    if (n.toLowerCase() === 'hoje') return Math.floor(Date.now() / 864e5)
    const p = byName(n); if (!p) throw new Error(`não existe “${n}”`)
    const v = row.props?.[p.id]
    if (p.type === 'date' && typeof v === 'string') return Math.floor(new Date(v + 'T12:00').getTime() / 864e5)
    if (p.type === 'checkbox') return v ? 1 : 0
    const n2 = typeof v === 'number' ? v : Number(v); return isNaN(n2) ? 0 : n2
  }
  // tokenizador
  const names = props.map(p => p.name).sort((a, b) => b.length - a.length)
  const toks: (string | number)[] = []; let s = expr.replace(/prop\(\s*"([^"]+)"\s*\)/gi, (_, n) => `\u00ab${n}\u00bb`)
  while (s.length) {
    s = s.replace(/^\s+/, ''); if (!s) break
    let m: RegExpMatchArray | null
    if ((m = s.match(/^\u00ab([^\u00bb]+)\u00bb/))) { toks.push(valOf(m[1])); s = s.slice(m[0].length); continue }
    if ((m = s.match(/^\d+(?:[.,]\d+)?/))) { toks.push(Number(m[0].replace(',', '.'))); s = s.slice(m[0].length); continue }
    if ((m = s.match(/^(min|max|arred|abs)\s*\(/i))) { toks.push(m[1].toLowerCase()); toks.push('('); s = s.slice(m[0].length); continue }
    if ('+-*/(),×÷'.includes(s[0])) { toks.push(s[0] === '×' ? '*' : s[0] === '÷' ? '/' : s[0]); s = s.slice(1); continue }
    const nm = [...names, 'hoje'].find(n => s.toLowerCase().startsWith(n.toLowerCase()))
    if (nm) { toks.push(valOf(nm)); s = s.slice(nm.length); continue }
    return 'erro: ' + s.slice(0, 12)
  }
  let i = 0
  const peek = () => toks[i], next = () => toks[i++]
  const expr0 = (): number => { let v = term(); while (peek() === '+' || peek() === '-') { const o = next(); const r = term(); v = o === '+' ? v + r : v - r } return v }
  const term = (): number => { let v = fac(); while (peek() === '*' || peek() === '/') { const o = next(); const r = fac(); v = o === '*' ? v * r : r === 0 ? NaN : v / r } return v }
  const fac = (): number => {
    const t = next()
    if (t === '-') return -fac()
    if (typeof t === 'number') return t
    if (t === '(') { const v = expr0(); if (next() !== ')') throw new Error(')'); return v }
    if (t === 'min' || t === 'max' || t === 'arred' || t === 'abs') {
      next(); const args = [expr0()]; while (peek() === ',') { next(); args.push(expr0()) } if (next() !== ')') throw new Error(')')
      return t === 'min' ? Math.min(...args) : t === 'max' ? Math.max(...args) : t === 'abs' ? Math.abs(args[0]) : Math.round(args[0] * 10 ** (args[1] ?? 0)) / 10 ** (args[1] ?? 0)
    }
    throw new Error('fórmula incompleta')
  }
  try { const v = expr0(); if (i < toks.length) return 'erro'; return isFinite(v) ? Math.round(v * 100) / 100 : 'erro: divisão por zero' }
  catch (e) { return 'erro: ' + (e instanceof Error ? e.message : '') }
}

/* ---------- CSV → banco de dados ---------- */

export function parseCsv(text: string): string[][] {
  const sep = (text.split('\n')[0].match(/;/g)?.length ?? 0) > (text.split('\n')[0].match(/,/g)?.length ?? 0) ? ';' : text.includes('\t') ? '\t' : ','
  const rows: string[][] = []; let row: string[] = [], cell = '', q = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++ } else if (c === '"') q = false; else cell += c }
    else if (c === '"') q = true
    else if (c === sep) { row.push(cell); cell = '' }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); if (row.some(x => x.trim())) rows.push(row); row = []; cell = '' }
    else cell += c
  }
  row.push(cell); if (row.some(x => x.trim())) rows.push(row)
  return rows.map(r => r.map(x => x.trim()))
}

/** Adivinha o tipo de cada coluna do CSV. */
export function guessCol(vals: string[]): { type: Prop['type']; conv: (v: string) => string | number | boolean | undefined } {
  const f = vals.filter(Boolean)
  const br = (v: string) => { const m = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/.exec(v); return m ? `${m[3].length === 2 ? '20' + m[3] : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : undefined }
  const num = (v: string) => Number(v.replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.').replace(/[R$%\s]/g, ''))
  if (f.length && f.every(v => br(v))) return { type: 'date', conv: v => br(v) }
  if (f.length && f.every(v => /^(sim|não|nao|true|false|x|)$/i.test(v))) return { type: 'checkbox', conv: v => /^(sim|true|x)$/i.test(v) }
  if (f.length && f.every(v => !isNaN(num(v)))) return { type: 'number', conv: v => v ? num(v) : undefined }
  const uniq = new Set(f)
  if (f.length >= 4 && uniq.size <= Math.max(3, f.length / 3) && uniq.size <= 12) return { type: 'select', conv: v => v || undefined }
  return { type: 'text', conv: v => v || undefined }
}
