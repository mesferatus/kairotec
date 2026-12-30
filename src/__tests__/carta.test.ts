import { describe, expect, it } from 'vitest'
import { CARTAS, cartaDoDia, pedeCarta } from '../lib/carta'
import { sorteaveis, sorteiaTema, temaDoDia, trocaFavorito } from '../lib/surpresa'
import { simboloUri, temEnfeite } from '../lib/ornatos'
import { truquePedido } from '../lib/truques'
import { THEMES } from '../lib/temas'
import { parseQuick } from '../lib/parse'

const dia = (n: number) => new Date(2026, 11, 30 + n, 9)
describe('carta do dia', () => {
  it('é a mesma o dia inteiro e passa por todas antes de repetir', () => {
    expect(cartaDoDia(new Date(2026, 11, 30, 0, 1))).toBe(cartaDoDia(new Date(2026, 11, 30, 23, 59)))
    expect(new Set(CARTAS.map((_, i) => cartaDoDia(dia(i)).nome)).size).toBe(CARTAS.length)
  })
  it('a Kai entende o pedido sem confundir com o truque nem com tarefa', () => {
    for (const f of ['carta do dia', 'Kai, tira uma carta pra mim', 'quero minha carta do dia!', 'puxa uma carta']) expect(pedeCarta(f), f).toBe(true)
    for (const f of ['abre as cartas', 'enviar carta para o fornecedor', 'escrever uma carta de apresentação', 'quero uma carta de crédito']) expect(pedeCarta(f), f).toBe(false)
    expect(truquePedido('abre as cartas')?.id).toBe('cartas')
  })
})
describe('tema surpresa e favoritos', () => {
  it('nunca cai no alto contraste nem repete o tema em uso', () => {
    expect(sorteaveis()).not.toContain('contraste')
    for (const r of [0, .5, .999]) expect(sorteiaTema('kai', undefined, () => r)).not.toBe('kai')
  })
  it('com 2 favoritos ou mais, só entre eles; todo dia muda', () => {
    expect(sorteiaTema('cafe', ['cafe', 'taro'], () => 0)).toBe('taro')
    expect(sorteaveis(['taro']).length).toBeGreaterThan(50)
    for (let i = 0; i < 60; i++) expect(['cafe', 'taro', 'oceano']).toContain(temaDoDia(dia(i), ['cafe', 'taro', 'oceano']))
    expect(new Set(Array.from({ length: 60 }, (_, i) => temaDoDia(dia(i)))).size).toBeGreaterThan(25)
  })
  it('sem favoritos, dois dias seguidos nunca são iguais', () => {
    for (let i = 0; i < 400; i++) expect(temaDoDia(dia(i)), `dia ${i}`).not.toBe(temaDoDia(dia(i + 1)))
    for (let i = 0; i < 400; i++) expect(temaDoDia(dia(i), ['cafe', 'taro']), `dia ${i}`).not.toBe(temaDoDia(dia(i + 1), ['cafe', 'taro']))
  })
  it('coração marca e desmarca', () => { expect(trocaFavorito(undefined, 'taro')).toEqual(['taro']); expect(trocaFavorito(['taro', 'cafe'], 'taro')).toEqual(['cafe']) })
  it('todo tema com enfeite tem o símbolo como imagem', () => { for (const t of THEMES.filter(t => temEnfeite(t.id))) expect(simboloUri(t.id), t.id).toContain('svg') })
})
describe('meio-dia e meia-noite', () => {
  const agora = new Date(2026, 11, 30, 9), q = (f: string) => parseQuick(f, [], agora)
  it('viram horário', () => {
    expect(q('almoço meio-dia')).toMatchObject({ kind: 'event', title: 'almoço', start: '12:00', end: '13:00' })
    expect(q('Almoço com a Ana amanhã ao meio dia e meia')).toMatchObject({ title: 'Almoço com a Ana', start: '12:30', date: '2026-12-31' })
    expect(q('reunião sexta das 10h ao meio-dia')).toMatchObject({ start: '10:00', end: '12:00', date: '2027-01-01' })
    expect(q('plantão hoje 22h à meia-noite')).toMatchObject({ start: '22:00', end: '23:59', date: '2026-12-30' })
  })
  it('meia-noite fecha o dia dito', () => {
    expect(q('virada hoje à meia-noite')).toMatchObject({ title: 'virada', start: '00:00', date: '2026-12-31' })
    expect(q('backup sexta meia-noite')).toMatchObject({ start: '00:00', date: '2027-01-02' })
  })
  it('não mexe em outras palavras', () => { expect(q('comprar meia preta').start).toBeUndefined(); expect(q('trabalhar meio dia-útil').start).toBeUndefined() })
})
