import { describe, expect, it } from 'vitest'
import { parseBlocks } from '../lib/markdown'
import { semMarcacao } from '../lib/texto'

describe('markdown da Kai', () => {
  it('separa títulos, listas, código e parágrafos', () => {
    const b = parseBlocks('## Plano\nPrimeiro:\n- **abrir** a planilha\n- conferir\n\n1. um\n2. dois\n\n```\nx = 1\n```\n> dica\n---')
    expect(b.map(x => x.t)).toEqual(['h', 'p', 'ul', 'ol', 'code', 'quote', 'hr'])
    expect(b[2]).toMatchObject({ t: 'ul', itens: ['**abrir** a planilha', 'conferir'] })
    expect(b[4]).toMatchObject({ t: 'code', s: 'x = 1' })
  })
  it('entende tabela e lista com •', () => {
    const b = parseBlocks('| A | B |\n|---|---|\n| 1 | 2 |\n\n• 📄 Nota: texto')
    expect(b[0]).toMatchObject({ t: 'table', cab: ['A', 'B'], linhas: [['1', '2']] })
    expect(b[1]).toMatchObject({ t: 'ul', itens: ['📄 Nota: texto'] })
  })
  it('nunca trava em texto estranho', () => {
    expect(parseBlocks('```\nsem fim').length).toBe(1)
    expect(parseBlocks('|so uma|').length).toBe(1)
  })
  it('tira a marcação para a voz', () => {
    expect(semMarcacao('### Oi\n- **negrito** e [link](https://x.y)')).toBe('Oi\nnegrito e link')
  })
})
