/** Separa o texto (markdown leve das respostas da Kai) em blocos. Quem desenha é components/Markdown.tsx. */

export type Bloco =
  | { t: 'p'; linhas: string[] }
  | { t: 'h'; n: number; s: string }
  | { t: 'ul' | 'ol'; itens: string[]; inicio?: number }
  | { t: 'quote'; linhas: string[] }
  | { t: 'code'; s: string; lang?: string }
  | { t: 'table'; cab: string[]; linhas: string[][] }
  | { t: 'hr' }

const BULLET = /^\s*([-*•·]|\d+[.)])\s+/
const celulas = (l: string) => l.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim())

/** Separa o texto em blocos (exportado para testes). */
export function parseBlocks(text: string): Bloco[] {
  const ls = text.replace(/\r\n?/g, '\n').split('\n')
  const out: Bloco[] = []
  let i = 0
  while (i < ls.length) {
    const l = ls[i]
    if (!l.trim()) { i++; continue }
    const fence = l.match(/^\s*```\s*([\w-]*)/)
    if (fence) {
      const corpo: string[] = []; i++
      while (i < ls.length && !/^\s*```/.test(ls[i])) corpo.push(ls[i++])
      i++; out.push({ t: 'code', s: corpo.join('\n'), lang: fence[1] || undefined }); continue
    }
    const h = l.match(/^\s*(#{1,6})\s+(.*)$/)
    if (h) { out.push({ t: 'h', n: Math.min(3, h[1].length), s: h[2].replace(/\s*#+\s*$/, '') }); i++; continue }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) { out.push({ t: 'hr' }); i++; continue }
    if (/^\s*\|.*\|\s*$/.test(l) && i + 1 < ls.length && /^\s*\|?\s*:?-{2,}/.test(ls[i + 1])) {
      const cab = celulas(l); i += 2
      const linhas: string[][] = []
      while (i < ls.length && /^\s*\|.*\|\s*$/.test(ls[i])) linhas.push(celulas(ls[i++]))
      out.push({ t: 'table', cab, linhas }); continue
    }
    if (/^\s*>/.test(l)) {
      const q: string[] = []
      while (i < ls.length && /^\s*>/.test(ls[i])) q.push(ls[i++].replace(/^\s*>\s?/, ''))
      out.push({ t: 'quote', linhas: q }); continue
    }
    if (BULLET.test(l)) {
      const ordenada = /^\s*\d+[.)]\s+/.test(l)
      const inicio = ordenada ? parseInt(l, 10) : undefined
      const itens: string[] = []
      while (i < ls.length && (BULLET.test(ls[i]) && /^\s*\d+[.)]\s+/.test(ls[i]) === ordenada || (itens.length && /^\s{2,}\S/.test(ls[i]) && !BULLET.test(ls[i])))) {
        if (BULLET.test(ls[i])) itens.push(ls[i].replace(BULLET, '')); else itens[itens.length - 1] += ' ' + ls[i].trim()
        i++
      }
      out.push({ t: ordenada ? 'ol' : 'ul', itens, inicio }); continue
    }
    const p: string[] = []
    while (i < ls.length && ls[i].trim() && !BULLET.test(ls[i]) && !/^\s*(#{1,6}\s|>|```)/.test(ls[i])) p.push(ls[i++])
    if (!p.length) p.push(ls[i++]) // segurança: nunca trava
    out.push({ t: 'p', linhas: p })
  }
  return out
}
