/*
 * Tempo de resposta das telas mais pesadas (Notas, Entregas): do clique até a tela desenhada.
 * Guarda as 10 últimas medidas de cada tela, só neste aparelho, e mostra no diagnóstico.
 */
const K = 'kairotec:telas'
type Med = Record<string, number[]>
const ler = (): Med => { try { return JSON.parse(localStorage.getItem(K) ?? '{}') } catch { return {} } }

export function registrarTela(nome: string, ms: number) {
  if (!(ms > 0) || ms > 60000) return
  const m = ler(); m[nome] = [...(m[nome] ?? []), Math.round(ms)].slice(-10)
  try { localStorage.setItem(K, JSON.stringify(m)) } catch { /* sem espaço */ }
}
/** Mediana por tela, ex.: { Notas: 140, Entregas: 90 } */
export function temposDasTelas(): Record<string, number> {
  const m = ler(), out: Record<string, number> = {}
  for (const [k, xs] of Object.entries(m)) { const s = [...xs].sort((a, b) => a - b); if (s.length) out[k] = s[Math.floor(s.length / 2)] }
  return out
}
/** Mede do 1º render até o navegador pintar a tela (chame no corpo do componente com useRef + useEffect). */
export function medirAtePintar(nome: string, inicio: number) {
  requestAnimationFrame(() => setTimeout(() => registrarTela(nome, performance.now() - inicio), 0))
}
