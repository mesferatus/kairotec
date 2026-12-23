import { describe, expect, it } from 'vitest'
import { horariosLivres, planoFoco } from './livre'
import { eventsOn } from './recur'
import type { CalEvent, Task } from './types'

const seg = new Date(2026, 11, 21, 7, 0) // segunda 07:00
const ev = (date: string, start: string, end: string, x: Partial<CalEvent> = {}) => ({ id: date + start, title: 'R', date, start, end, ...x }) as CalEvent
describe('horariosLivres', () => {
  it('pula reuniões e fim de semana', () => {
    const v = horariosLivres([ev('2026-12-21', '08:00', '10:00')], seg, 1)
    expect(v[0]).toEqual({ date: '2026-12-21', start: '10:00', end: '11:00' })
    expect(horariosLivres([], new Date(2026, 11, 26, 7), 2)).toEqual([])
  })
  it('não oferece horário que já passou hoje', () => {
    expect(horariosLivres([], new Date(2026, 11, 21, 15, 10), 1)[0].start).toBe('15:30')
  })
})
describe('planoFoco', () => {
  it('reserva sem sobrepor', () => {
    const ts = [{ id: 'a', title: 'A', status: 'todo', due: '2026-12-22', estimate: 2 }, { id: 'b', title: 'B', status: 'todo', due: '2026-12-22' }] as Task[]
    const p = planoFoco(ts, [], seg)
    expect(p.map(x => [x.task.id, x.vaga.start, x.vaga.end])).toEqual([['a', '08:00', '10:00'], ['b', '10:00', '11:00']])
  })
})
describe('evento de vários dias', () => {
  it('aparece em todos os dias', () => {
    const e = ev('2026-12-21', '09:00', '18:00', { ateDia: '2026-12-23' })
    expect(eventsOn([e], '2026-12-22')).toHaveLength(1)
    expect(eventsOn([e], '2026-12-24')).toHaveLength(0)
  })
})
