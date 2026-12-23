import { describe, it, expect } from 'vitest'
import { entradaDoDia, paginaDiarioKai, tituloDiarioKai } from '../lib/diarioKai'
import { anoEmNumeros } from '../lib/anoEmNumeros'
import { mapaFoco } from '../lib/insights'
import { itensDisponiveis } from '../lib/loja'
import { passosSugeridos, cargaDoDia, foraDoExpediente } from '../lib/tarefasExtra'
import { temaDoLink, temaParaLink } from '../lib/tema'
import { reacaoClima } from '../lib/clima'
import type { Data } from '../lib/types'

const base = (): Data => ({ tasks: [], events: [], notes: [], projects: [], settings: { theme: 'x', userName: 'Ana', weekStart: 1, autoExcel: false, autoCloud: false } } as unknown as Data)

describe('Diário da Kai', () => {
  it('escreve só nos dias com algo', () => {
    const d = base(); d.tasks = [{ id: 't', title: 'Fechar frete', status: 'done', priority: 'media', doneAt: '2026-12-10', due: '2026-12-11', createdAt: '2026-12-01' } as Data['tasks'][number]]
    expect(entradaDoDia(d, '2026-12-10')).toContain('Fechar frete')
    expect(entradaDoDia(d, '2026-12-09')).toBeNull()
    const md = paginaDiarioKai(d, 2026, 11, new Date(2026, 11, 20, 12))!
    expect(md).toContain('10'); expect(tituloDiarioKai(2026, 11)).toBe('Diário da Kai · Dezembro 2026')
    expect(paginaDiarioKai(base(), 2026, 11, new Date(2026, 11, 20, 12))).toBeNull()
  })
})

describe('Lote D', () => {
  it('ano em números conta tarefas do ano', () => {
    const d = base(); d.tasks = [{ id: 't', title: 'A', status: 'done', priority: 'media', doneAt: '2026-03-02', createdAt: '2026-03-01' } as Data['tasks'][number]]
    expect(anoEmNumeros(d, 2026)).toContain('**1**')
  })
  it('foco por hora reparte o tempo', () => {
    const d = base(), a = new Date(2026, 11, 21, 9, 30), b = new Date(2026, 11, 21, 10, 30)
    d.tasks = [{ id: 't', title: 'A', status: 'todo', priority: 'media', createdAt: '', timeLog: [{ start: a.toISOString(), end: b.toISOString() }] } as unknown as Data['tasks'][number]]
    const m = mapaFoco(d, 30, new Date(2026, 11, 22)); expect(m.flat().reduce((x, y) => x + y, 0)).toBeCloseTo(1, 1)
  })
  it('loja libera um item por mês', () => {
    expect(itensDisponiveis(new Date(2026, 11, 1)).some(i => i.mes)).toBe(false)
    expect(itensDisponiveis(new Date(2027, 1, 1)).filter(i => i.mes).length).toBe(2)
  })
  it('passos, carga, expediente, tema e clima', () => {
    expect(passosSugeridos('Montar apresentação do trimestre')[0]).toMatch(/mensagem/)
    expect(cargaDoDia([{ id: 'a', title: 'x', status: 'todo', priority: 'media', due: '2026-12-21', estimate: 120 } as Data['tasks'][number]], '2026-12-21').horas).toBe(2)
    expect(foraDoExpediente({ hora: '18:00', projetos: ['p'] }, new Date(2026, 11, 21, 19))).toBe(true)
    expect(foraDoExpediente({ hora: '18:00', projetos: ['p'] }, new Date(2026, 11, 21, 10))).toBe(false)
    const t = { fundo: '#101418', texto: '#f4f6fb', destaque: '#8fd1c4' }; expect(temaDoLink(temaParaLink(t, 'https://x/'))).toEqual(t)
    expect(reacaoClima({ chuva: 80, max: 25, min: 18, codigo: 3, em: 0 })?.icone).toBe('☂️')
  })
})
