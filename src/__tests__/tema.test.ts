import { describe, it, expect } from 'vitest'
import { temaVars, mix, contraste, TEMA_PADRAO } from '../lib/tema'

describe('meu tema', () => {
  it('mistura cores', () => {
    expect(mix('#000000', '#ffffff', .5)).toBe('#808080')
    expect(mix('#102030', '#102030', .7)).toBe('#102030')
  })
  it('calcula contraste como a WCAG', () => {
    expect(contraste('#000000', '#ffffff')).toBeCloseTo(21, 0)
    expect(contraste('#777777', '#777777')).toBeCloseTo(1, 5)
  })
  it('reconhece tema claro e escuro', () => {
    expect(temaVars(TEMA_PADRAO)['color-scheme']).toBe('dark')
    expect(temaVars({ fundo: '#fafafa', texto: '#111111', destaque: '#2f7d62' })['color-scheme']).toBe('light')
  })
  it('texto sobre o destaque fica legível', () => {
    for (const destaque of ['#ffd98a', '#2f7d62', '#8f1d3a', '#b8c2ff']) {
      const v = temaVars({ ...TEMA_PADRAO, destaque })
      expect(contraste(destaque, v['--accent-ink'])).toBeGreaterThanOrEqual(4.5)
    }
  })
})
