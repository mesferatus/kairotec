import { describe, expect, it } from 'vitest'
import { createElement, Fragment, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { comIcones, iconePagina, rotuloPagina, semEmoji } from '../lib/comIcones'
import { ICONE_DO_EMOJI, TRACOS } from '../lib/icones'

const html = (x: ReactNode) => renderToStaticMarkup(createElement(Fragment, null, x))
const texto = (x: ReactNode) => html(x).replace(/<svg.*?<\/svg>/g, '[i]').replace(/\u00a0/g, ' ')

describe('emojis viram ícones na interface', () => {
  it('troca o emoji do começo, com ou sem seletor de variação', () => {
    expect(texto(comIcones('📂 Abrir pasta'))).toBe('[i] Abrir pasta')
    expect(texto(comIcones('⚙️ Ajustes'))).toBe('[i] Ajustes')
  })
  it('no fim: enfeite sai, o que tem sentido vira ícone', () => {
    expect(texto(comIcones('Pronto ✨'))).toBe('Pronto')
    expect(texto(comIcones('Foco iniciado 🍅'))).toBe('[i] Foco iniciado')
  })
  it('não mexe no que a pessoa escreveu no meio nem em texto comum', () => {
    expect(texto(comIcones('✅ “Festa 🎂 da Ana” criada'))).toBe('[i] “Festa 🎂 da Ana” criada')
    expect(comIcones('Sem emoji 10')).toBe('Sem emoji 10')
  })
  it('página: padrão vira traço, escolhido continua', () => {
    expect(texto(iconePagina('📄'))).toBe('[i]'); expect(iconePagina('🍓')).toBe('🍓')
    expect(texto(rotuloPagina('📄 Plano'))).toBe('[i] Plano'); expect(rotuloPagina('🎯 Metas')).toBe('🎯 Metas')
  })
  it('texto puro e todos os ícones do mapa existem', () => {
    expect(semEmoji('🌙 Clássicos')).toBe('Clássicos')
    expect(Object.values(ICONE_DO_EMOJI).filter(n => !TRACOS[n])).toEqual([])
  })
})
