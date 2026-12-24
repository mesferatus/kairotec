import { describe, it, expect } from 'vitest'
import { comDia, diaDaPagina, diarioComoNotas, guardarPaginasNoDiario, juntarDias, semVazios } from '../lib/diario'
import { mergeData } from '../lib/cloudsync'
import type { Data, Note } from '../lib/types'

const nota = (n: Partial<Note>): Note => ({ id: 'x', title: '', body: '', folder: 'Diário', tags: [], updatedAt: '2026-12-20T21:00:00.000Z', ...n })
const base = (notes: Note[] = [], extra: Partial<Data> = {}): Data => ({ version: 1, tasks: [], events: [], projects: [], notes, updatedAt: '', settings: { theme: 'x', userName: 'Ana', weekStart: 1, autoExcel: false, autoCloud: false, pastasNotas: [{ id: 'pd', nome: 'Diário' }, { id: 'pt', nome: 'Trabalho' }] }, ...extra } as unknown as Data)
const MODELO = '_quarta-feira, 23 de dezembro_\n\n**Como estou:** \n\n**Quem te ajudou hoje?**\n- \n\n**O que rolou hoje:**\n- Fechei o frete\n\n**Aprendi:**\n- \n\n**Amanhã eu quero:**\n- [ ] '

describe('Diário', () => {
  it('reconhece as páginas antigas de diário e só elas', () => {
    expect(diaDaPagina(nota({ title: 'Diário — 19/12/2026' }))).toBe('2026-12-19')
    expect(diaDaPagina(nota({ title: 'Diário · 23/12/2026' }))).toBe('2026-12-23')
    expect(diaDaPagina(nota({ title: 'Fechamento 20/12', tags: ['diario'] }))).toBe('2026-12-20')
    expect(diaDaPagina(nota({ title: 'Fechamento 31/12', tags: ['diario'], updatedAt: '2027-01-02T10:00:00.000Z' }))).toBe('2026-12-31')
    expect(diaDaPagina(nota({ title: 'Fechamento 20/12' }))).toBeUndefined()
    expect(diaDaPagina(nota({ title: 'Diário de bordo' }))).toBeUndefined()
  })
  it('tira o que ficou em branco do modelo e guarda o que foi escrito', () => {
    expect(semVazios(MODELO)).toBe('**O que rolou hoje:**\n- Fechei o frete')
    expect(semVazios('# Título meu\n## Parte\ntexto')).toBe('# Título meu\n## Parte\ntexto')
  })
  it('leva as páginas para o diário, com as originais na lixeira', () => {
    const d = base([
      nota({ id: 'diario-2026-12-19', title: 'Diário — 19/12/2026', body: '**Humor:** 🙂  \n> dia bom\n\n## ✅ Feito hoje\n- Frete\n\n## 🌅 Plano para amanhã\n- [ ] Ligar' }),
      nota({ id: 'b', title: 'Diário · 23/12/2026', pasta: 'pd', body: MODELO }),
      nota({ id: 'k1', title: 'Diário da Kai · Dezembro 2026', pasta: 'pd', diarioKai: '2026-12', locked: true, body: '_oi_\n\n### quarta-feira, 23 (até agora)\nRiscamos a doca.\n\n### sábado, 5\nDia calmo.' }),
      nota({ id: 'k2', title: 'Diário da Kai · Dezembro 2026', pasta: 'pd', diarioKai: '2026-12', locked: true, body: '### sábado, 5\nDia calmo.' }),
      nota({ id: 'foto', title: 'Diário · 22/12/2026', body: '![foto](data:x)' }),
      nota({ id: 'ata', title: 'Ata', body: 'oi' }),
    ], { diario: [{ date: '2026-12-19', mood: 4, text: 'dia bom' }] })
    const r = guardarPaginasNoDiario(d)!, dia = (id: string) => r.data.diarioDias!.find(x => x.id === id)
    expect(r.paginas).toBe(4)
    expect(dia('2026-12-19')!.antigo).toBe('## ✅ Feito hoje\n- Frete\n\n## 🌅 Plano para amanhã\n- [ ] Ligar')
    expect(dia('2026-12-23')).toMatchObject({ kai: 'Riscamos a doca.' }); expect(dia('2026-12-23')!.antigo).toContain('Fechei o frete')
    expect(dia('2026-12-05')!.kai).toBe('Dia calmo.')
    expect(r.data.notes.filter(n => !n.trashed).map(n => n.id)).toEqual(['foto', 'ata'])
    expect(r.data.notes.find(n => n.id === 'b')!.body).toBe(MODELO)
    expect(r.data.settings.pastasNotas!.map(p => p.id)).toEqual(['pt'])
    expect(guardarPaginasNoDiario(r.data)).toBeNull()
    // tirou da lixeira: fica no caderno
    expect(guardarPaginasNoDiario({ ...r.data, notes: r.data.notes.map(n => ({ ...n, trashed: false })) })).toBeNull()
  })
  it('sincroniza sem perder o texto antigo nem ressuscitar o que foi limpo', () => {
    expect(juntarDias({ id: 'd', texto: 'novo', editadoEm: '2' }, { id: 'd', antigo: 'velho' })).toMatchObject({ texto: 'novo', antigo: 'velho' })
    expect(juntarDias({ id: 'd', antigo: 'velho' }, { id: 'd', texto: 'junto', antigo: '', editadoEm: '2' })).toMatchObject({ texto: 'junto', antigo: '' })
    const a = comDia(base(), '2026-12-24', { texto: 'A' }, '1'), b = comDia(base(), '2026-12-23', { texto: 'B' }, '1')
    expect(mergeData(a, b).diarioDias!.map(x => x.id).sort()).toEqual(['2026-12-23', '2026-12-24'])
  })
  it('vira página para a busca e as exportações', () => {
    const d = comDia(comDia(base(), '2026-12-24', { texto: 'Oi' }), '2026-12-24', { plano: ['Ligar'] })
    expect(d.diarioDias).toHaveLength(1)
    expect(diarioComoNotas(d)[0]).toMatchObject({ title: 'Diário · 24/12/2026', body: 'Oi\n\n**Plano para o dia seguinte**\n- Ligar' })
  })
})
