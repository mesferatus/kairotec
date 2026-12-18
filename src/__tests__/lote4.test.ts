import { describe, expect, it } from 'vitest'
import { diffLinhas, ladoALado } from '../lib/diff'
import { mapaCalor, metaDoMes } from '../lib/insights'
import { avisosKai } from '../lib/avisoKai'
import type { Data } from '../lib/types'

const base = (x: Partial<Data> = {}) => ({ version: 1, updatedAt: '', projects: [], tasks: [], notes: [], events: [], settings: { theme: 'kai', userName: 'T', weekStart: 1, autoExcel: false, autoCloud: false }, ...x }) as unknown as Data

describe('comparar versões', () => {
  it('marca linhas que saíram e entraram, alinhadas', () => {
    const d = diffLinhas('a\nb\nc\nd', 'a\nB\nc')
    expect(d.filter(x => x.tipo === 'saiu').map(x => x.texto)).toEqual(['b', 'd'])
    expect(d.filter(x => x.tipo === 'entrou').map(x => x.texto)).toEqual(['B'])
    const r = ladoALado(d)
    expect(r[1]).toEqual({ antes: { tipo: 'saiu', texto: 'b' }, agora: { tipo: 'entrou', texto: 'B' } })
    expect(r[3].agora).toBeUndefined()
  })
})

describe('insights', () => {
  const now = new Date(2026, 11, 18, 17)
  const tk = (id: string, doneAt: string, due?: string) => ({ id, title: id, status: 'done', priority: 'media', tags: [], createdAt: '2026-12-01', doneAt, due })
  it('mapa de calor por dia e hora', () => {
    const m = mapaCalor(base({ tasks: [tk('a', new Date(2026, 11, 17, 9, 30).toISOString()), tk('b', '2026-12-17')] as Data['tasks'] }), 30, now)
    expect(m[4][1]).toBe(1) // quinta, faixa 9h
    expect(m.flat().reduce((a, b) => a + b, 0)).toBe(1) // sem horário não conta
  })
  it('meta do mês', () => {
    const d = base({ tasks: [tk('a', '2026-12-05T10:00:00Z', '2026-12-06'), tk('b', '2026-12-10T10:00:00Z', '2026-12-08'), tk('c', '2026-11-10T10:00:00Z', '2026-11-20')] as Data['tasks'] })
    expect(metaDoMes(d, 50, now)).toMatchObject({ pct: 50, total: 2, bateu: true })
    expect(metaDoMes(d, 90, now).bateu).toBe(false)
  })
})

describe('lembrete de pausa', () => {
  it('só com a opção ligada, nos horários', () => {
    const at = new Date(2026, 11, 18, 10, 5)
    expect(avisosKai(base(), at, new Set()).some(a => a.tipo === 'pausa')).toBe(false)
    const d = base(); d.settings.kaiLembraPausa = true
    expect(avisosKai(d, at, new Set()).some(a => a.tipo === 'pausa')).toBe(true)
    expect(avisosKai(d, new Date(2026, 11, 18, 11, 5), new Set()).some(a => a.tipo === 'pausa')).toBe(false)
  })
})
