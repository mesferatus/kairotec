import { describe, expect, it } from 'vitest'
import { diasAte, fonteCss, fraseDoDia, novoWidget, progresso, TAMANHOS, TIPOS } from '../lib/widgets'

describe('widgets da área de trabalho', () => {
  it('calcula o progresso do dia, semana, mês e ano', () => {
    // quinta-feira, 17/12/2026, meio-dia; semana começando na segunda
    const p = progresso(new Date(2026, 11, 17, 12), 1)
    expect(p.dia).toBe(50)
    expect(p.semana).toBe(50)
    expect(p.mes).toBe(Math.round((16.5 / 31) * 100))
    expect(p.ano).toBeGreaterThan(95)
    expect(progresso(new Date(2026, 0, 1, 0), 1).ano).toBe(0)
  })
  it('todo tipo tem tamanho de janela e a anotação nasce amarelinha', () => {
    for (const t of TIPOS) expect(TAMANHOS[t.tipo]).toHaveLength(2)
    expect(novoWidget('notas').fundo).toBe('solido')
  })
  it('conta os dias até a data', () => {
    const hoje = new Date(2026, 11, 17, 15)
    expect(diasAte('2026-12-17', hoje)).toBe(0)
    expect(diasAte('2026-12-25', hoje)).toBe(8)
    expect(diasAte('2026-12-10', hoje)).toBe(-7)
    expect(diasAte('', hoje)).toBeNull()
    expect(diasAte('25/12', hoje)).toBeNull()
  })
  it('cria widgets com padrões por tipo e ids únicos', () => {
    const a = novoWidget('relogio'), b = novoWidget('relogio')
    expect(a.id).not.toBe(b.id)
    expect(a.fundo).toBe('nenhum'); expect(a.ativo).toBe(true)
    expect(novoWidget('fotos').intervalo).toBe(30)
  })
  it('fonte desconhecida cai na padrão e a frase muda por dia', () => {
    expect(fonteCss('nao-existe')).toBe(fonteCss('sora'))
    expect(fraseDoDia(new Date(2026, 0, 1))).not.toBe(fraseDoDia(new Date(2026, 0, 2)))
  })
})

import { makeRoutines } from '../lib/rotinas'
import type { Data } from '../lib/types'
describe('rotinas novas', () => {
  const api = { upsertTask: () => undefined, upsertEvent: () => undefined, upsertNote: () => undefined, guardarNoDiario: () => undefined, toast: () => undefined }
  const base = { version: 1, projects: [], notes: [], events: [], tasks: [], settings: { theme: 'cafe', userName: '', weekStart: 1, autoExcel: false, autoCloud: false } } as unknown as Data
  it('rodam com dados vazios sem quebrar', () => {
    for (const r of makeRoutines(api)) expect(typeof r.run(base).text).toBe('string')
  })
  it('prioridades escolhe no máximo 5 e oferece marcar', () => {
    const tasks = Array.from({ length: 8 }, (_, i) => ({ id: 't' + i, title: 'T' + i, status: 'todo', priority: 'media', tags: [], createdAt: '2026-01-01' }))
    const r = makeRoutines(api).find(x => x.id === 'prioridades')!.run({ ...base, tasks } as unknown as Data)
    expect(r.text.split('\n')).toHaveLength(5)
    expect(r.action?.label).toContain('5')
  })
})
