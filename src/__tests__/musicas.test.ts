import { describe, expect, it } from 'vitest'
import { DURACAO, MUSICAS, nomeDaMusica, partitura } from '../lib/musicas'
import { THEMES } from '../lib/temas'

const ids = [...THEMES.map(t => t.id), 'meu']
describe('uma música da dancinha por tema', () => {
  it('todo tema tem a sua, e não sobra música sem tema', () => {
    expect(Object.keys(MUSICAS).sort()).toEqual([...ids].sort())
  })
  it('nenhuma repete nome nem melodia', () => {
    const ms = Object.values(MUSICAS)
    expect(new Set(ms.map(m => m[0])).size).toBe(ms.length)
    expect(new Set(ms.map(m => m[4].replace(/[ .-]/g, ''))).size).toBe(ms.length)
  })
  it.each(ids)('%s: escrita certa e notas dentro do que dá para ouvir', id => {
    const [, , , , mel, ac] = MUSICAS[id], comps = mel.split(' ')
    expect(mel).toMatch(/^[0-9a-c][0-9a-c .-]*$/); expect(comps).toHaveLength(4); expect(ac).toMatch(/^\d{4}$/)
    expect(new Set(comps.map(c => c.length)).size).toBe(1)
    for (const n of partitura(id)) {
      expect(n.t).toBeGreaterThanOrEqual(0); expect(n.t).toBeLessThan(DURACAO); expect(n.dur).toBeGreaterThan(0)
      if (n.hz !== undefined) { expect(n.hz).toBeGreaterThan(50); expect(n.hz).toBeLessThan(3000) }
    }
  })
  it('tema desconhecido toca a original', () => {
    expect(nomeDaMusica('nao-existe')).toBe(nomeDaMusica('meu')); expect(nomeDaMusica('toString')).toBe(nomeDaMusica('meu'))
  })
})
