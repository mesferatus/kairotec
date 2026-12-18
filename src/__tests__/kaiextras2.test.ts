import { describe, expect, it } from 'vitest'
import { duplicadas, frequentes, pautaDoProjeto, resumoLocal, tarefasDaAta } from '../lib/kaiextras'
import { avisosKai } from '../lib/avisoKai'
import { jeito } from '../lib/llm'
import type { Data } from '../lib/types'

const base = (extra: Partial<Data> = {}): Data => ({ version: 1, updatedAt: '', projects: [{ id: 'p1', name: 'Inventário', color: '#000' }], tasks: [], events: [], notes: [],
  settings: { theme: 'kai', userName: 'T', weekStart: 1, autoExcel: false, autoCloud: false }, ...extra } as Data)
const tk = (id: string, title: string, x: Record<string, unknown> = {}) => ({ id, title, status: 'todo', priority: 'media', tags: [], createdAt: '', ...x })

describe('ata → tarefas', () => {
  it('pega as linhas de ação e ignora o resto', () => {
    const a = tarefasDaAta('Reunião de inventário\nParticipantes: Ana, Bia\n- Enviar contagem da doca 2 sexta\n- [x] já feito antes\nAção: revisar divergências\nVerificar etiquetas do lote 4\nObs: tudo ok', base(), new Date(2026, 11, 16))
    expect(a.map(x => (x as { titulo: string }).titulo)).toEqual(['Enviar contagem da doca 2', 'revisar divergências', 'Verificar etiquetas do lote 4'])
    expect((a[0] as { prazo?: string }).prazo).toBe('2026-12-18')
  })
})

describe('outras ajudas', () => {
  it('acha tarefas parecidas', () => {
    expect(duplicadas([tk('a', 'Revisar relatório OTIF'), tk('b', 'revisar o relatório de OTIF'), tk('c', 'Ligar fornecedor')] as Data['tasks']).length).toBe(1)
  })
  it('monta pauta do projeto', () => {
    const md = pautaDoProjeto(base({ tasks: [tk('a', 'Contar doca', { projectId: 'p1', due: '2026-12-01' })] as Data['tasks'] }), 'inventario', new Date(2026, 11, 18))!
    expect(md).toContain('Atrasadas'); expect(md).toContain('Contar doca')
    expect(pautaDoProjeto(base(), 'nada')).toBeNull()
  })
  it('perguntas frequentes e resumo local', () => {
    expect(frequentes(['O que tenho hoje?', 'o que tenho hoje', 'oi', 'Planeja'])).toEqual(['O que tenho hoje?'])
    expect(resumoLocal('Uma frase curta aqui só. ' .repeat(1) + 'O estoque da doca dois caiu muito. O estoque precisa de contagem. Hoje choveu bastante na cidade. O estoque vai ser recontado amanhã cedo.', 2)).toContain('estoque')
  })
  it('jeito automático', () => {
    expect(jeito(base(), new Date(2026, 11, 16, 10))).toBe('trabalho')
    expect(jeito(base(), new Date(2026, 11, 19, 10))).toBe('divertida')
  })
  it('brecha entre reuniões sugere tarefa rápida e fim do dia resume', () => {
    const d = base({ events: [{ id: 'e', title: 'Daily', date: '2026-12-18', start: '10:00', end: '10:30' }] as Data['events'], tasks: [tk('t', 'Responder e-mail', { estimate: .5 })] as Data['tasks'] })
    const a = avisosKai(d, new Date(2026, 11, 18, 9, 30), new Set())
    expect(a.find(x => x.tipo === 'brecha')?.texto).toContain('Responder e-mail')
    expect(avisosKai(d, new Date(2026, 11, 18, 18, 30), new Set()).some(x => x.tipo === 'fim')).toBe(true)
  })
})
