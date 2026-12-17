import { describe, expect, it } from 'vitest'
import { diasAte, fonteCss, fraseDoDia, novoWidget } from '../lib/widgets'

describe('widgets da área de trabalho', () => {
  it('conta os dias até a data', () => {
    const hoje = new Date(2026, 11, 17, 15)
    expect(diasAte('2026-12-17', hoje)).toBe(0)
    expect(diasAte('2026-12-25', hoje)).toBe(8)
    expect(diasAte('2026-12-10', hoje)).toBe(-7)
    expect(diasAte('', hoje)).toBeNull()
    expect(diasAte('25/12', hoje)).toBeNull()
  })
  it('cria widgets com padrões por tipo e ids únicos', () => {
    const a = novoWidget('relogio'), b = novoWidget('relogio')
    expect(a.id).not.toBe(b.id)
    expect(a.fundo).toBe('nenhum'); expect(a.ativo).toBe(true)
    expect(novoWidget('fotos').intervalo).toBe(30)
  })
  it('fonte desconhecida cai na padrão e a frase muda por dia', () => {
    expect(fonteCss('nao-existe')).toBe(fonteCss('sora'))
    expect(fraseDoDia(new Date(2026, 0, 1))).not.toBe(fraseDoDia(new Date(2026, 0, 2)))
  })
})
