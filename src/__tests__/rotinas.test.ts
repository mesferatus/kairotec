import { describe, it, expect } from 'vitest'
import { slotDue, makeRoutines } from '../lib/rotinas'

const seg8h30 = new Date(2026, 11, 14, 8, 30) // segunda, 14/12/2026 08:30

describe('rotinas agendadas', () => {
  it('roda depois do horário no dia certo, uma vez', () => {
    const a = { on: true, dia: 1, hora: '08:00' }
    expect(slotDue(a, seg8h30)).toBe('2026-12-14T08:00')
    expect(slotDue({ ...a, ultimo: '2026-12-14T08:00' }, seg8h30)).toBeNull()
  })
  it('não roda antes do horário, em outro dia ou desligada', () => {
    expect(slotDue({ on: true, dia: 1, hora: '09:00' }, seg8h30)).toBeNull()
    expect(slotDue({ on: true, dia: 2, hora: '08:00' }, seg8h30)).toBeNull()
    expect(slotDue({ on: false, dia: 1, hora: '08:00' }, seg8h30)).toBeNull()
  })
  it('todo dia, e recupera o horário de ontem à noite ao abrir de manhã', () => {
    expect(slotDue({ on: true, dia: -1, hora: '07:00' }, seg8h30)).toBe('2026-12-14T07:00')
    expect(slotDue({ on: true, dia: -1, hora: '22:00' }, seg8h30)).toBe('2026-12-13T22:00')
    expect(slotDue({ on: true, dia: -1, hora: '22:00', ultimo: '2026-12-13T22:00' }, seg8h30)).toBeNull()
  })
  it('desiste se passou de 12 horas', () => {
    expect(slotDue({ on: true, dia: 0, hora: '08:00' }, seg8h30)).toBeNull()
  })
  it('as quatro rotinas rodam sobre dados vazios', () => {
    const api = { upsertTask: () => 0, upsertEvent: () => 0, upsertNote: () => 0, guardarNoDiario: () => {}, toast: () => {} }
    const d = { version: 1, updatedAt: '', projects: [], tasks: [], events: [], notes: [], settings: { theme: 'cafe', userName: '', weekStart: 1, autoExcel: false, autoCloud: false } } as never
    for (const r of makeRoutines(api)) expect(r.run(d).text.length).toBeGreaterThan(0)
  })
})
