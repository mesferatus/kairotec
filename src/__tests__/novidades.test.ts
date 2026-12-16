import { describe, it, expect } from 'vitest'
import { NOVIDADES, naoVistas } from '../lib/novidades'

describe('o que há de novo', () => {
  it('ids em ordem, do mais novo para o mais antigo', () => {
    expect(NOVIDADES.map(n => n.id)).toEqual([...NOVIDADES.map(n => n.id)].sort().reverse())
  })
  it('mostra só o que não foi visto', () => {
    expect(naoVistas(undefined)).toHaveLength(1)
    expect(naoVistas(NOVIDADES[0].id)).toEqual([])
    expect(naoVistas(NOVIDADES[1].id)).toEqual([NOVIDADES[0]])
  })
})
