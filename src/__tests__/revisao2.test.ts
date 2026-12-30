import { describe, it, expect } from 'vitest'
import { parseQuick } from '../lib/parse'
import { gerarIcs } from '../lib/icsAssinar'
import { mergeData } from '../lib/cloudsync'
import { carimbar } from '../lib/carimbo'
import type { Data } from '../lib/types'

const p = (s: string, now = new Date(2026, 11, 30, 10)) => parseQuick(s, [], now)
const base = { version: 1, updatedAt: '1', projects: [], events: [], notes: [], tasks: [], settings: { theme: 'cafe', userName: '' } } as unknown as Data

describe('frases com dia e hora', () => {
  it('"todo dia N" é mensal; com medida, é diário', () => {
    expect(p('todo dia 31 fechamento')).toMatchObject({ title: 'fechamento', repeat: 'mensal', date: '2026-12-31' })
    expect(p('pagar o curso todo dia 5')).toMatchObject({ title: 'pagar o curso', repeat: 'mensal', date: '2027-01-05' })
    expect(p('ler todo dia 30 min')).toMatchObject({ title: 'ler 30 min', repeat: 'diaria' })
    expect(p('todo dia revisar e-mail')).toMatchObject({ title: 'revisar e-mail', repeat: 'diaria' })
    expect(p('todo dia 9h daily')).toMatchObject({ title: 'daily', repeat: 'diaria', start: '09:00' })
  })
  it('dia ou hora que não existe fica no título', () => {
    expect(p('viagem dia 32')).toMatchObject({ title: 'viagem dia 32' }); expect(p('viagem dia 32').date).toBeUndefined()
    expect(p('entregar 31/02').date).toBeUndefined(); expect(p('aula 29/02/2027').date).toBeUndefined()
    expect(p('academia às 25h')).toMatchObject({ kind: 'task', title: 'academia às 25h' })
  })
  it('acha a próxima data que existe', () => {
    expect(p('consulta 29/02').date).toBe('2028-02-29')
    expect(p('conferir dia 31', new Date(2027, 1, 10)).date).toBe('2027-03-31')
    expect(p('daqui a 1 mês revisar', new Date(2027, 0, 31)).date).toBe('2027-02-28')
    expect(p('dentista 15/01 10h30')).toMatchObject({ date: '2027-01-15', start: '10:30' })
    expect(p('relatório 30/12').date).toBe('2026-12-30')
  })
  it('"das 14h às 15h30" não deixa sobra no título', () => {
    expect(p('reunião das 14h às 15h30 amanhã')).toMatchObject({ title: 'reunião', start: '14:00', end: '15:30' })
    expect(p('plantão das 22h às 24h')).toMatchObject({ title: 'plantão', start: '22:00', end: '23:59' })
  })
})

it('agenda por link: evento de vários dias sai inteiro', () => {
  const ics = gerarIcs({ ...base, events: [{ id: 'v', title: 'Viagem', date: '2026-12-30', ateDia: '2027-01-03', start: '09:00', end: '10:00' }] })
  expect(ics).toContain('DTSTART;VALUE=DATE:20261230'); expect(ics).toContain('DTEND;VALUE=DATE:20270104')
})

describe('ajustes nos dois aparelhos', () => {
  const muda = (d: Data, s: object, em: string) => carimbar(d, { ...d, settings: { ...d.settings, ...s } }, em)
  it('de cada ajuste fica o mudado por último, de qualquer lado', () => {
    const pc = muda(base, { theme: 'oceano' }, '2026-12-30T10:00:00Z'), cel = muda(base, { userName: 'Cal' }, '2026-12-30T10:01:00Z')
    for (const m of [mergeData(cel, pc), mergeData(pc, cel)]) expect(m.settings).toMatchObject({ theme: 'oceano', userName: 'Cal' })
    const depois = muda(cel, { theme: 'neon' }, '2026-12-30T10:02:00Z')
    for (const m of [mergeData(depois, pc), mergeData(pc, depois)]) expect(m.settings.theme).toBe('neon')
  })
  it('desligar também vale, e quem não tem carimbo segue como antes', () => {
    const ligado = muda(base, { ocultarFeitas: true }, '2026-12-30T10:00:00Z')
    const desligado = JSON.parse(JSON.stringify(muda(ligado, { ocultarFeitas: undefined }, '2026-12-30T10:05:00Z'))) as Data
    for (const m of [mergeData(ligado, desligado), mergeData(desligado, ligado)]) expect(m.settings.ocultarFeitas).toBeUndefined()
    expect(mergeData(base, { ...base, settings: { ...base.settings, theme: 'neon' } }).settings.theme).toBe('cafe')
  })
})
