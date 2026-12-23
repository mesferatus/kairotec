import { describe, it, expect } from 'vitest'
import { nextDate } from '../lib/recur'
import { parseQuick } from '../lib/parse'
import { easter, season } from '../lib/life'
import { pctDelta, kpiAlert } from '../lib/kpi'
import { splitSteps, styleReply } from '../lib/texto'
import { encryptText, decryptText } from '../lib/cloudsync'
import { train, predict } from '../lib/kaiml'

describe('recorrência flexível', () => {
  it('quinzenal soma 14 dias', () => { expect(nextDate(new Date(2026, 0, 1), 'quinzenal').getDate()).toBe(15) })
  it('1ª segunda do mês', () => {
    const r = parseQuick('reunião toda 1ª segunda do mês', [], new Date(2026, 11, 9))
    expect(r.repeat).toBe('mensal_semana'); expect(r.date).toBe('2027-01-04')
  })
  it('a cada 15 dias', () => { expect(parseQuick('pagar fornecedor a cada 15 dias', [], new Date(2026, 11, 9)).repeat).toBe('quinzenal') })
})

describe('temas de época', () => {
  it('calcula a Páscoa', () => { expect(easter(2026).toDateString()).toBe(new Date(2026, 3, 5).toDateString()); expect(easter(2027).getDate()).toBe(28) })
  it('estação da Páscoa', () => { expect(season(new Date(2026, 3, 2))).toBe('pascoa'); expect(season(new Date(2026, 6, 2))).toBeUndefined() })
})

describe('indicadores e respostas', () => {
  it('compara períodos', () => { expect(pctDelta(12, 10)).toBe(20); expect(pctDelta(5, 0)).toBeNull() })
  it('alerta abaixo da meta', () => { expect(kpiAlert({ nome: 'OTIF', meta: 95, unidade: '%' }, 90)).toContain('abaixo'); expect(kpiAlert({ nome: 'OTIF', meta: 95 }, 97)).toBeNull() })
  it('quebra em passos', () => { expect(splitSteps('Fazer relatório').length).toBeGreaterThan(2) })
  it('resposta curta', () => { expect(styleReply('Um. Dois. Três. Quatro.', 'curto')).toBe('Um. Dois.') })
})

describe('sincronização criptografada', () => {
  it('ida e volta com a senha', async () => {
    const c = await encryptText('{"a":1}', 'segredo123')
    expect(c.startsWith('KTENC1.')).toBe(true); expect(c).not.toContain('"a"')
    expect(await decryptText(c, 'segredo123')).toBe('{"a":1}')
    await expect(decryptText(c, 'errada')).rejects.toThrow()
    expect(await decryptText('{"x":2}')).toBe('{"x":2}')
  })
})

describe('ML da Kai', () => {
  const s = [
    ['quais tarefas estão atrasadas', 'atrasadas'], ['o que está atrasado', 'atrasadas'], ['tem algo vencido', 'atrasadas'],
    ['crie uma tarefa', 'criar'], ['adicionar tarefa nova', 'criar'], ['anota uma tarefa pra mim', 'criar'],
    ['como foi minha semana', 'resumo'], ['resumo da semana', 'resumo'], ['me dá um resumo', 'resumo'],
  ].map(([text, label]) => ({ text, label }))
  const m = train(s)
  it('acerta frase nova', () => { expect(predict(m, 'tarefas atrasadas hoje').label).toBe('atrasadas') })
  it('tolera erro de digitação', () => { expect(predict(m, 'rezumo semana').label).toBe('resumo') })
})

import { eventsOn as evOn, nextDate as nd2, diaUtilDoMes } from '../lib/recur'
describe('repetições mais ricas', () => {
  it('a cada 3 semanas', () => { const d = nd2(new Date(2026, 0, 5), 'cada_n_semanas', 3); expect([d.getMonth(), d.getDate()]).toEqual([0, 26]) })
  it('2º dia útil do mês', () => {
    expect(diaUtilDoMes(new Date(2026, 1, 3))).toBe(2) // fev/2026: dia 2 é segunda
    const d = nd2(new Date(2026, 1, 3), 'dia_util_mes'); expect([d.getMonth(), d.getDate()]).toEqual([2, 3]) // mar/2026: 2 é segunda, 3 é o 2º útil
  })
  it('todo ano e exceção num dia', () => {
    const ev = { id: 'a', title: 'x', date: '2026-01-06', start: '09:00', end: '10:00', repeat: 'semanal' as const, excecoes: ['2026-01-13'] }
    expect(evOn([ev], '2026-01-13')).toHaveLength(0); expect(evOn([ev], '2026-01-20')).toHaveLength(1)
    expect(nd2(new Date(2026, 4, 10), 'anual').getFullYear()).toBe(2027)
  })
})
