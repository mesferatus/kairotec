import { describe, expect, it } from 'vitest'
import { feriado, feriadosDoAno } from '../lib/feriados'
import { avisosKai } from '../lib/avisoKai'
import type { Data } from '../lib/types'

describe('feriados', () => {
  it('fixos e móveis (Páscoa)', () => {
    expect(feriado('2026-12-25')).toBe('Natal')
    expect(feriado('2026-04-03')).toBe('Sexta-feira Santa') // Páscoa 2026 = 5/abr
    expect(feriado('2026-02-17')).toMatch(/Carnaval/)
    expect(feriado('2027-03-26')).toBe('Sexta-feira Santa') // Páscoa 2027 = 28/mar
    expect(feriado('2026-12-24')).toBeUndefined()
    expect(Object.keys(feriadosDoAno(2030)).length).toBe(13)
  })
})

describe('maratona de reuniões', () => {
  const ev = (id: string, start: string, end: string) => ({ id, title: id, date: '2026-12-18', start, end })
  const d = (events: unknown[]) => ({ version: 1, updatedAt: '', projects: [], tasks: [], notes: [], events, settings: { theme: 'kai', userName: 'T', weekStart: 1, autoExcel: false, autoCloud: false } }) as unknown as Data
  it('avisa com 3 seguidas logo à frente', () => {
    const a = avisosKai(d([ev('a', '10:00', '11:00'), ev('b', '11:05', '12:00'), ev('c', '12:00', '13:00')]), new Date(2026, 11, 18, 9, 30), new Set())
    expect(a.some(x => x.tipo === 'maratona')).toBe(true)
  })
  it('não avisa com intervalo grande', () => {
    const a = avisosKai(d([ev('a', '10:00', '11:00'), ev('b', '12:00', '13:00'), ev('c', '13:05', '14:00')]), new Date(2026, 11, 18, 9, 30), new Set())
    expect(a.some(x => x.tipo === 'maratona')).toBe(false)
  })
})
