/*
 * Cartões de estudo gerados das suas notas, com repetição espaçada (caixas de Leitner).
 * Viram cartão: linhas "pergunta :: resposta", pares "P: … / R: …" e títulos que terminam com "?" seguidos de texto.
 */
import type { Data } from './types'
import { bnToMd, type BnBlock } from './bn'

export interface Cartao { id: string; frente: string; verso: string; pagina: string; paginaId: string }
const INTERVALO = [0, 1, 3, 7, 14, 30, 60]
const hash = (s: string) => { let h = 5381; for (const c of s) h = ((h << 5) + h + c.charCodeAt(0)) >>> 0; return h.toString(36) }
const limpa = (s: string) => s.replace(/^[-*>\s]+/, '').replace(/\*\*|__|`/g, '').trim()

export function cartoesDasNotas(d: Data): Cartao[] {
  const out: Cartao[] = []
  for (const n of d.notes) {
    if (n.trashed || n.cofre) continue
    const md = (n.doc as BnBlock[] | undefined)?.length ? bnToMd(n.doc as BnBlock[]) : n.body
    const L = md.split('\n'), add = (f: string, v: string) => { f = limpa(f); v = limpa(v); if (f && v && f.length < 300) out.push({ id: hash(n.id + '|' + f), frente: f, verso: v, pagina: n.title || 'Sem título', paginaId: n.id }) }
    for (let i = 0; i < L.length; i++) {
      const l = L[i], m = l.match(/^(.+?)\s*::\s*(.+)$/)
      if (m) { add(m[1], m[2]); continue }
      const p = l.match(/^\s*(?:[-*]\s*)?(?:P|Pergunta)\s*:\s*(.+)$/i), r = L[i + 1]?.match(/^\s*(?:[-*]\s*)?(?:R|Resposta)\s*:\s*(.+)$/i)
      if (p && r) { add(p[1], r[1]); i++; continue }
      const h = l.match(/^#{2,4}\s+(.+\?)\s*$/)
      if (h) { const corpo: string[] = []; for (let k = i + 1; k < L.length && !/^#{1,4}\s/.test(L[k]); k++) if (L[k].trim()) corpo.push(L[k]); if (corpo.length) add(h[1], corpo.slice(0, 4).join(' ')) }
    }
  }
  return out
}

export function cartoesParaHoje(d: Data, hoje = new Date().toISOString().slice(0, 10)) {
  return cartoesDasNotas(d).filter(c => (d.cartoes?.[c.id]?.proxima ?? '') <= hoje)
}

/** Acertou: sobe de caixa (intervalo maior). Errou: volta para a primeira (revê amanhã). */
export function responder(d: Data, id: string, acertou: boolean, hoje = new Date()): Data['cartoes'] {
  const atual = d.cartoes?.[id]?.caixa ?? 0, caixa = acertou ? Math.min(INTERVALO.length - 1, atual + 1) : 0
  const prox = new Date(hoje); prox.setDate(prox.getDate() + (acertou ? INTERVALO[caixa] : 1))
  return { ...d.cartoes, [id]: { caixa, proxima: prox.toISOString().slice(0, 10) } }
}
