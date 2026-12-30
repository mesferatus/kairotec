import { describe, expect, it } from 'vitest'
import { visualImpressora } from '../lib/impressora'
import { contraste } from '../lib/tema'
import { THEMES } from '../lib/temas'
import { ligarRecibo, novoWidget } from '../lib/widgets'

describe('impressorinha com tema', () => {
  it('fica legível em todos os temas', () => {
    for (const t of [...THEMES.map(x => x.id), 'meu']) {
      const v = visualImpressora({ theme: t })
      for (const [a, b, min] of [[v.rotulo, v.corpoA, 4.5], [v.rotulo, v.corpoB, 4.5], [v.tinta, v.papel, 7], [v.apagada, v.papel, 4.5], [v.botaoTinta, v.botao, 4.5]] as const) expect(contraste(a, b), `${t}: ${a} em ${b}`).toBeGreaterThanOrEqual(min)
    }
  })
  it('acompanha o tema do app até você escolher', () => {
    expect(visualImpressora({ theme: 'nuvem' })).toMatchObject({ tema: 'nuvem', papelForma: 'nuvem', forma: 'nuvem' })
    expect(visualImpressora({ theme: 'nuvem', impressora: { tema: 'taro', papel: 'ticket' } })).toMatchObject({ tema: 'taro', papelForma: 'ticket', forma: 'redonda' })
    expect(visualImpressora({ theme: 'cafe', impressora: { tema: 'nao-existe' } }).tema).toBe('cafe')
  })
  it('o recibo é um só: liga de novo em vez de repetir', () => {
    const a = ligarRecibo([novoWidget('relogio')]); expect(a).toHaveLength(2)
    const b = ligarRecibo(a.map(w => ({ ...w, ativo: false }))); expect(b).toHaveLength(2)
    expect(b.find(w => w.tipo === 'recibo')!.ativo).toBe(true); expect(b.find(w => w.tipo === 'relogio')!.ativo).toBe(false)
  })
})
