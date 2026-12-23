import { describe, it, expect } from 'vitest'
import { zipar } from '../lib/zip'
import { paginasObsidian } from '../lib/obsidian'
import type { Data } from '../lib/types'

describe('exportar para o Obsidian', () => {
  it('zip válido com assinatura e um arquivo por página, em pastas', async () => {
    const d = { tasks: [], events: [], projects: [], settings: { pastasNotas: [{ id: 'p', nome: 'Trabalho' }] }, notes: [
      { id: 'a', title: 'Doca 2', body: 'ver [[Fornecedor X]]', folder: 'Geral', tags: ['doca'], updatedAt: '2026-12-01T00:00:00Z', pasta: 'p' },
      { id: 'b', title: 'Sub', body: 'x', folder: 'Geral', tags: [], updatedAt: '2026-12-01T00:00:00Z', parentId: 'a' },
      { id: 'c', title: 'Lixo', body: '', folder: 'Geral', tags: [], updatedAt: '2026-12-01T00:00:00Z', trashed: true },
    ] } as unknown as Data
    const ps = paginasObsidian(d)
    expect(ps.map(p => p.nome)).toEqual(['Kairotec/Trabalho/Doca 2.md', 'Kairotec/Trabalho/Doca 2/Sub.md'])
    expect(ps[0].texto).toContain('[[Fornecedor X]]'); expect(ps[0].texto).toContain('tags: ["doca"]')
    const b = new Uint8Array(await zipar(ps).arrayBuffer())
    expect([...b.slice(0, 4)]).toEqual([0x50, 0x4b, 3, 4]); expect([...b.slice(-22, -18)]).toEqual([0x50, 0x4b, 5, 6])
  })
})
