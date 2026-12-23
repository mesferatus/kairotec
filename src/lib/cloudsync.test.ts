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

describe('conflitos e usarVersao', () => {
  it('lista os dois lados e troca a versão', async () => {
    const { conflitos, usarVersao } = await import('./cloudsync')
    type D = import('./types').Data
    const base = { version: 1, events: [], notes: [], projects: [], settings: {} }
    const a = { ...base, tasks: [{ id: 't', title: 'Daqui', editadoEm: '2026-01-02' }] } as unknown as D
    const b = { ...base, tasks: [{ id: 't', title: 'De lá', editadoEm: '2026-01-01' }] } as unknown as D
    const c = conflitos(a, b)
    expect(c.n).toBe(1); expect(c.itens[0].ficou).toBe('deste')
    const d = usarVersao(a, c.itens[0], 'doOutro')
    expect(d.tasks[0].title).toBe('De lá'); expect(d.tasks[0].editadoEm! > '2026-01-02').toBe(true)
  })
})
