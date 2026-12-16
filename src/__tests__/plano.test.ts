import { describe, it, expect } from 'vitest'
import type { Data } from '../lib/types'
import { planWeek, projectRisk, weeklyReport, styleProfile, freeSlots, plainReport } from '../lib/plano'
import { kai } from '../lib/kai'

const now = new Date(2026, 11, 14, 8, 0) // segunda
const t = (id: string, o: object) => ({ id, title: id, status: 'todo', priority: 'media', tags: [], createdAt: '2026-12-01', ...o })
const base = (): Data => ({ version: 1, updatedAt: '', settings: { theme: 'x', userName: '', weekStart: 1, autoExcel: false, autoCloud: false },
  projects: [{ id: 'p1', name: 'Inbound', color: '#f00' }, { id: 'p2', name: 'Folga', color: '#0f0' }],
  tasks: [t('A', { projectId: 'p1', due: '2026-12-15', estimate: 12 }), t('B', { projectId: 'p1', due: '2026-12-10' }), t('C', { projectId: 'p1', due: '2026-12-11' }), t('D', { projectId: 'p2', due: '2026-12-31', estimate: 2 })] as Data['tasks'],
  events: [{ id: 'e', title: 'Reunião', date: '2026-12-14', start: '09:00', end: '11:00' }], notes: [] })

describe('plano', () => {
  it('janelas livres descontam reuniões', () => {
    expect(freeSlots(base(), '2026-12-14')).toEqual([[660, 720], [780, 1080]])
  })
  it('planeja a semana sem passar do prazo e sem sobrepor reunião', () => {
    const p = planWeek(base(), now)
    expect(p.acoes.length).toBeGreaterThan(0)
    const ev = p.acoes.filter(a => a.tipo === 'criar_evento') as { data: string; inicio: string }[]
    expect(ev.some(e => e.data === '2026-12-14' && e.inicio < '11:00')).toBe(false)
    expect(p.sobra.map(x => x.id)).toContain('A') // 12h não cabem até terça
  })
  it('risco por projeto', () => {
    const r = projectRisk(base(), now)
    expect(r[0].nome).toBe('Inbound'); expect(r[0].nivel).toBe('risco')
    expect(r.find(x => x.nome === 'Folga')?.nivel).toBe('ok')
  })
  it('relatório semanal e texto simples', () => {
    const r = weeklyReport(base(), now)
    expect(r.body).toContain('Inbound')
    expect(plainReport(r.body)).not.toMatch(/\*\*|^#/m)
  })
  it('aprende o jeito de escrever', () => {
    expect(styleProfile(['oi', 'vc viu?', 'blz', 'manda pra mim', 'ta bom'])).toMatchObject({ curto: true, informal: true })
    expect(styleProfile(['oi'])).toBeNull()
  })
  it('kai: planeja e relatório semanal', () => {
    expect(kai(base(), 'planeja minha semana', [], now).intent).toBe('planejar')
    expect(kai(base(), 'gera o relatório semanal', [], now).intent).toBe('semanal')
  })
})
