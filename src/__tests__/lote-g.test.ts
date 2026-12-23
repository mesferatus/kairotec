import { describe, it, expect } from 'vitest'
import { kai } from '../lib/kai'
import { applyActions } from '../lib/ai'
import { ouviuKai } from '../lib/eiKai'
import { sentimento, personaReply } from '../lib/texto'
import { gruposPorDia } from '../lib/tarefasExtra'
import { planWeek, planText } from '../lib/plano'
import type { Data } from '../lib/types'

const base = () => ({
  tasks: [
    { id: 't1', title: 'Relatório OTIF', status: 'todo', priority: 'media', tags: [], createdAt: '', due: '2026-12-24', resp: 'Ana' },
    { id: 't3', title: 'Relatório de estoque', status: 'todo', priority: 'media', tags: [], createdAt: '', due: '2026-12-26' },
    { id: 't2', title: 'Inventário doca', status: 'todo', priority: 'media', tags: [], createdAt: '', estimate: 2 }],
  events: [{ id: 'e1', title: 'Reunião com fornecedor', date: '2026-12-24', start: '09:00', end: '10:00' }, { id: 'e2', title: 'Daily inbound', date: '2026-12-21', start: '08:30', end: '08:45', repeat: 'diaria' }],
  notes: [], projects: [], settings: { theme: 'x', userName: 'C', weekStart: 1 } } as unknown as Data)
const now = new Date('2026-12-23T10:00:00')

describe('Kai entende frases soltas e lembra da conversa', () => {
  it('tira e remarca reunião', () => {
    const d = base()
    expect(kai(d, 'tira aquela reunião', [], now).acoes).toEqual([{ tipo: 'apagar_evento', id: 'e1', data: '2026-12-24' }])
    expect(kai(d, 'muda para 10h', [], now).acoes).toEqual([{ tipo: 'mover_evento', id: 'e1', data: '2026-12-24', inicio: '10:00', fim: '11:00' }])
    expect(kai(d, 'cancela a daily de amanhã', [], now).acoes).toEqual([{ tipo: 'apagar_evento', id: 'e2', data: '2026-12-24' }])
  })
  it('"e a outra?" pega a próxima', () => {
    const d = base()
    expect(kai(d, 'adia o relatório para segunda', [], now).acoes[0]).toMatchObject({ id: 't1' })
    expect(kai(d, 'e a outra?', [], now).acoes[0]).toMatchObject({ id: 't3', prazo: '2026-12-28' })
    expect(kai(d, 'joga isso pra sexta', [], now).acoes[0]).toMatchObject({ id: 't3', prazo: '2026-12-25' })
  })
  it('apaga tarefa com tombstone e evento repetido só no dia', () => {
    const d = base(), r = kai(d, 'deleta a tarefa inventário', [], now)
    expect(r.acoes).toEqual([{ tipo: 'apagar_tarefa', id: 't2' }])
    const n = applyActions(d, [...r.acoes, { tipo: 'apagar_evento', id: 'e2', data: '2026-12-24' }])
    expect(n.tasks.map(t => t.id)).not.toContain('t2'); expect(n.apagados?.[0].id).toBe('t2'); expect(n.events.find(e => e.id === 'e2')?.excecoes).toEqual(['2026-12-24'])
  })
  it('cobrança, melhor hora e tabela de atrasadas', () => {
    const d = base()
    expect(kai(d, 'escreve um e-mail de cobrança do relatório OTIF', [], now).texto).toContain('Olá Ana')
    const m = kai(d, 'qual a melhor hora para o inventário?', [], now)
    expect(m.acoes[0]).toMatchObject({ tipo: 'criar_evento', titulo: 'Foco: Inventário doca', data: '2026-12-23', inicio: '13:00', fim: '15:00' })
    const late = { ...base(), tasks: base().tasks.map(t => ({ ...t, due: '2026-12-01' })) }
    expect(kai(late, 'o que está atrasado?', [], now).texto).toContain('| Tarefa | Era para | Atraso |')
  })
})

describe('Lote G', () => {
  it('"Ei, Kai"', () => {
    expect(ouviuKai('ei Kai, o que tenho hoje?')).toEqual({ pedido: 'o que tenho hoje?' })
    expect(ouviuKai('hey kai')).toEqual({ pedido: '' }); expect(ouviuKai('o caixa está aberto')).toBeNull()
  })
  it('sentimento e personalidade', () => {
    expect(sentimento('obrigada, amei!')).toBe('love'); expect(sentimento('tô muito cansada e atrasada')).toBe('sad'); expect(sentimento('marca reunião amanhã')).toBeUndefined()
    expect(personaReply('Uhuu! 🎉 Marco como concluída?', 'direta')).toBe('Marco como concluída?')
    expect(personaReply('Feito!! Boa.', 'calma')).toBe('Feito. Boa.')
  })
  it('agrupa por dia', () => {
    const t = (id: string, due?: string, status = 'todo') => ({ id, title: id, status, priority: 'media', tags: [], createdAt: '', due }) as Data['tasks'][number]
    const g = gruposPorDia([t('a', '2026-12-20'), t('b', '2026-12-23'), t('c', '2026-12-24'), t('d', '2026-12-26'), t('e', '2027-01-10'), t('f'), t('g', '2026-12-23', 'done')], '2026-12-23')
    expect(g.map(x => [x.nome, x.ts.map(y => y.id).join('')])).toEqual([['⚠️ Atrasadas', 'a'], ['📍 Hoje', 'b'], ['🌅 Amanhã', 'c'], ['🗓️ Esta semana', 'd'], ['➡️ Depois', 'e'], ['Sem prazo', 'f'], ['✓ Concluídas', 'g']])
  })
  it('plano da semana explica dia cheio', () => {
    const d = base(); d.events = [{ id: 'x', title: 'Treinamento', date: '2026-12-23', start: '09:00', end: '18:00' } as Data['events'][number]]
    const p = planWeek(d, new Date('2026-12-23T08:00:00'))
    expect(p.conflitos?.some(c => /Quarta tem 9h de reunião/.test(c))).toBe(true); expect(planText(p)).toContain('🧩')
  })
})
