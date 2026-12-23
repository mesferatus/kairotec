import { describe, it, expect } from 'vitest'

describe('juntarJanelas', () => {
  it('pega item e ajustes da janela mais nova', async () => {
    const { juntarJanelas } = await import('./cloudsync')
    const base = { version: 1, tasks: [], events: [], notes: [], projects: [], settings: { theme: 'a' } } as unknown as import('./types').Data
    const a = { ...base, updatedAt: '2026-01-01T00:00:00Z', tasks: [{ id: 't1', title: 'A', editadoEm: '2026-01-01T00:00:00Z' }] } as unknown as import('./types').Data
    const b = { ...base, updatedAt: '2026-01-02T00:00:00Z', settings: { theme: 'b' }, tasks: [{ id: 't1', title: 'B', editadoEm: '2026-01-02T00:00:00Z' }, { id: 't2', title: 'nova' }] } as unknown as import('./types').Data
    const m = juntarJanelas(a, b)
    expect(m.settings.theme).toBe('b')
    expect(m.tasks.map(t => t.title).sort()).toEqual(['B', 'nova'])
  })
})
