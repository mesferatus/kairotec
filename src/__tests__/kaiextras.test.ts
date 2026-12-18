import { describe, expect, it } from 'vitest'
import { avisosKai } from '../lib/avisoKai'
import { resumoTabela, tabelaPrevia } from '../lib/anexo'
import { resumoSimples } from '../lib/kaiConversa'
import { parseReply, textoVisivel } from '../lib/llm'
import type { Data } from '../lib/types'

const base = (extra: Partial<Data> = {}): Data => ({ version: 1, updatedAt: '', projects: [], tasks: [], events: [], notes: [],
  settings: { theme: 'kai', userName: 'T', weekStart: 1, autoExcel: false, autoCloud: false }, ...extra } as Data)

describe('avisos da Kai', () => {
  const d = base({
    events: [{ id: 'e1', title: 'Daily', date: '2026-12-18', start: '09:10', end: '09:30' }] as Data['events'],
    tasks: [{ id: 't1', title: 'OTIF', status: 'todo', priority: 'alta', tags: [], createdAt: '', due: '2026-12-18' },
      { id: 't2', title: 'Inventário', status: 'todo', priority: 'media', tags: [], createdAt: '', due: '2026-12-10' }] as Data['tasks'],
  })
  it('avisa 10 min antes do compromisso, uma vez só', () => {
    const v = new Set<string>()
    const a = avisosKai(d, new Date(2026, 11, 18, 9, 2), v)
    expect(a.map(x => x.tipo)).toEqual(['evento'])
    expect(a[0].texto).toContain('8 minutos')
    v.add(a[0].id)
    expect(avisosKai(d, new Date(2026, 11, 18, 9, 3), v)).toEqual([])
  })
  it('às 16h lembra a entrega de hoje e o atraso', () => {
    const a = avisosKai(d, new Date(2026, 11, 18, 16, 5), new Set())
    expect(a.map(x => x.tipo).sort()).toEqual(['atraso', 'prazo'])
    expect(a.find(x => x.tipo === 'prazo')!.texto).toContain('OTIF')
  })
})

describe('arquivo na conversa', () => {
  it('resume a planilha e mostra a prévia em tabela', () => {
    const a = resumoTabela('base.xlsx', [['Item', 'Qtd'], ['A', '1'], ['B', '2'], ['', '']])
    expect(a.previa).toContain('2 linhas e 2 colunas')
    expect(tabelaPrevia([['a|b', 'c']])).toContain('a/b')
    expect(a.texto).toBe('Item\tQtd\nA\t1\nB\t2')
  })
})

describe('memória e streaming', () => {
  it('resumo simples lista os assuntos', () => {
    expect(resumoSimples([{ role: 'user', content: 'como faço PROCV' }, { role: 'assistant', content: 'assim' }], new Date(2026, 11, 18))).toBe('18/12: você falou sobre “como faço PROCV”')
    expect(resumoSimples([])).toBeNull()
  })
  it('esconde o bloco de ações enquanto chega e mantém código normal', () => {
    expect(textoVisivel('Feito!\n```acoes\n[{"tipo":')).toBe('Feito!')
    const r = parseReply('Use:\n```\n=PROCV(A2;B:C;2;0)\n```\n```acoes\n[]\n```', base())
    expect(r.texto).toContain('=PROCV')
  })
})
