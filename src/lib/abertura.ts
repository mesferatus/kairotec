/*
 * Mede quanto o app demora para abrir (até a 1ª tela) em cada versão e avisa no diagnóstico se piorou.
 * Guarda as 10 últimas medidas de cada uma das 5 últimas versões, só neste aparelho.
 */
const K = 'kairotec:abertura'
type Hist = { v: string; ms: number[] }[]
const mediana = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0 }
export const versaoAtual = () => document.querySelector<HTMLScriptElement>('script[type=module][src*="index-"]')?.src.match(/index-([\w-]+)\.js/)?.[1] ?? 'dev'

export function registrarAbertura(ms: number, v = versaoAtual()): { mediana: number; anterior?: number; piorou: boolean } {
  let h: Hist = []; try { h = JSON.parse(localStorage.getItem(K) ?? '[]') } catch { /* começa de novo */ }
  let atual = h.find(x => x.v === v); if (!atual) { atual = { v, ms: [] }; h.push(atual) }
  atual.ms = [...atual.ms, Math.round(ms)].slice(-10); h = h.slice(-5)
  try { localStorage.setItem(K, JSON.stringify(h)) } catch { /* sem espaço */ }
  const ant = h[h.indexOf(atual) - 1], m = mediana(atual.ms), ma = ant ? mediana(ant.ms) : undefined
  return { mediana: m, anterior: ma, piorou: !!ma && atual.ms.length >= 3 && m > 1500 && m > ma * 1.5 }
}
export function tempoDeAbertura(): { mediana: number; anterior?: number } | null {
  try { const h = JSON.parse(localStorage.getItem(K) ?? '[]') as Hist; const a = h[h.length - 1]; if (!a) return null; return { mediana: mediana(a.ms), anterior: h[h.length - 2] ? mediana(h[h.length - 2].ms) : undefined } } catch { return null }
}
