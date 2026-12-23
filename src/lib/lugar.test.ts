import { describe, it, expect } from 'vitest'
import { distanciaM, lugarNoTexto, lembretesNoLugar } from './lugar'

const empresa = { id: 'e', nome: 'Empresa', lat: -23.55, lon: -46.63, raio: 200 }
describe('lugar', () => {
  it('mede distância', () => {
    expect(distanciaM(empresa, { lat: -23.55, lon: -46.63 })).toBe(0)
    expect(Math.round(distanciaM(empresa, { lat: -23.551, lon: -46.63 }))).toBe(111)
  })
  it('acha o lugar no texto', () => {
    const r = lugarNoTexto('ligar pro fornecedor quando eu chegar na empresa', [empresa])
    expect(r.lugar?.id).toBe('e'); expect(r.resto).toBe('ligar pro fornecedor')
    expect(lugarNoTexto('ligar quando chegar no mercado', [empresa]).lugar).toBeUndefined()
  })
  it('dispara só perto', () => {
    const ls = [{ id: '1', lugar: 'e' }, { id: '2', lugar: 'e', done: true }, { id: '3' }]
    expect(lembretesNoLugar(ls, [empresa], { lat: -23.5505, lon: -46.6301 }).map(l => l.id)).toEqual(['1'])
    expect(lembretesNoLugar(ls, [empresa], { lat: -23.6, lon: -46.63 })).toHaveLength(0)
  })
})
