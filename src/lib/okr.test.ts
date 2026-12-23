import { describe, expect, it } from 'vitest'
import { trimestreDe, outroTrimestre, progressoKr, progressoOkr } from './okr'
import type { Data } from './types'

const d = { tasks: [{ id: 'a', projectId: 'p', status: 'done' }, { id: 'b', projectId: 'p', status: 'todo' }] } as unknown as Data
describe('okr', () => {
  it('trimestre', () => { expect(trimestreDe(new Date(2026, 11, 23))).toBe('2026-T4'); expect(outroTrimestre('2026-T4', 1)).toBe('2027-T1'); expect(outroTrimestre('2027-T1', -1)).toBe('2026-T4') })
  it('progresso manual e por projeto', () => {
    expect(progressoKr({ id: '1', texto: '', meta: 10, atual: 4 }, d)).toBe(40)
    expect(progressoKr({ id: '2', texto: '', meta: 0, atual: 0, projectId: 'p' }, d)).toBe(50)
    expect(progressoOkr({ id: 'o', trimestre: '', objetivo: '', krs: [{ id: '1', texto: '', meta: 10, atual: 10 }, { id: '2', texto: '', meta: 0, atual: 0, projectId: 'p' }] }, d)).toBe(75)
  })
})
