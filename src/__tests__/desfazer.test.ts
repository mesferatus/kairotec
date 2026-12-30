import { describe, it, expect } from 'vitest'
import { desfazerSo } from '../lib/desfazer'
import { mergeData } from '../lib/cloudsync'
import { carimbar } from '../lib/carimbo'
import { eventsOn } from '../lib/recur'
import { gerarIcs } from '../lib/icsAssinar'
import type { CalEvent, Data } from '../lib/types'

const base = { version: 1, updatedAt: '1', projects: [], events: [], notes: [], tasks: [], settings: { theme: 'cafe' } } as unknown as Data
const t = (id: string, x = {}) => ({ id, title: id, status: 'todo', priority: 'media', tags: [], createdAt: '', ...x }) as Data['tasks'][number]

describe('desfazer só a ação', () => {
  it('traz de volta a apagada, no lugar dela, sem mexer no que veio depois', () => {
    const antes = { ...base, tasks: [t('a'), t('b'), t('c')] }
    const depois = { ...antes, tasks: [antes.tasks[0], antes.tasks[2]], apagados: [{ id: 'b', at: '2026-12-30' }], lixeira: [{ kind: 'task' as const, item: antes.tasks[1], at: '2026-12-30' }] }
    const atual = { ...depois, tasks: [t('a'), t('c', { status: 'done' }), t('nova')] }
    const r = desfazerSo(atual, antes, depois)
    expect(r.tasks.map(x => [x.id, x.status])).toEqual([['a', 'todo'], ['b', 'todo'], ['c', 'done'], ['nova', 'todo']])
    expect(r.apagados).toEqual([]); expect(r.lixeira).toEqual([])
  })
  it('projeto removido volta com as tarefas dele, mantendo o que mudou nelas', () => {
    const antes = { ...base, projects: [{ id: 'p', name: 'P', color: '#fff' }], tasks: [t('a', { projectId: 'p' })] }
    const depois = { ...antes, projects: [], tasks: [{ ...antes.tasks[0], projectId: undefined }] }
    const r = desfazerSo({ ...depois, tasks: [{ ...depois.tasks[0], title: 'novo nome' }] }, antes, depois)
    expect(r.projects).toHaveLength(1); expect(r.tasks[0]).toMatchObject({ projectId: 'p', title: 'novo nome' })
  })
})

describe('restaurar e sincronizar', () => {
  const at = '2026-12-30T10:00:00.000Z', nuvem = { ...base, updatedAt: '2', apagados: [{ id: 'a', at }] }
  it('o que foi restaurado depois de apagado continua, dos dois lados', () => {
    const aqui = carimbar(base, { ...base, tasks: [t('a')] }, '2026-12-30T10:05:00.000Z')
    for (const m of [mergeData(aqui, nuvem), mergeData(nuvem, aqui)]) { expect(m.tasks).toHaveLength(1); expect(m.apagados).toEqual([]) }
  })
  it('o que foi apagado depois da última edição continua apagado', () => {
    const m = mergeData({ ...base, tasks: [t('a', { editadoEm: '2026-12-30T09:00:00.000Z' })] }, nuvem)
    expect(m.tasks).toHaveLength(0); expect(m.apagados).toHaveLength(1)
  })
})

describe('repetição no fim do mês', () => {
  const e = (date: string, repeat: CalEvent['repeat']) => ({ id: 'e', title: 'Fechamento', date, start: '09:00', end: '10:00', repeat }) as CalEvent
  const dias = (x: CalEvent, mes: string) => Array.from({ length: 31 }, (_, i) => `${mes}-${String(i + 1).padStart(2, '0')}`).filter(d => new Date(d + 'T12:00').getDate() === +d.slice(8) && eventsOn([x], d).length)
  it('dia 31 cai no último dia dos meses curtos, uma vez só', () => {
    const x = e('2026-12-31', 'mensal')
    expect(['2027-01', '2027-02', '2027-04', '2028-02'].flatMap(m => dias(x, m))).toEqual(['2027-01-31', '2027-02-28', '2027-04-30', '2028-02-29'])
    expect(dias(e('2026-12-15', 'mensal'), '2027-02')).toEqual(['2027-02-15'])
  })
  it('29 de fevereiro, todo ano', () => { expect(dias(e('2028-02-29', 'anual'), '2029-02')).toEqual(['2029-02-28']) })
  it('a agenda por link segue a mesma regra', () => { expect(gerarIcs({ ...base, events: [e('2026-12-31', 'mensal')] }).replace(/\r\n /g, '')).toContain('RRULE:FREQ=MONTHLY;BYMONTHDAY=28,29,30,31;BYSETPOS=-1') })
})
