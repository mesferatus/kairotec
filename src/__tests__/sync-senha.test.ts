import { describe, it, expect } from 'vitest'
import { encryptText, decryptText, mergeData, juntarJanelas } from '../lib/cloudsync'
import { cifrar, decifrar } from '../lib/cofre'
import { verificarSaude, liberarEspaco } from '../lib/saude'
import { exportarPacote, importarPacote } from '../lib/pacoteProjeto'
import type { Data } from '../lib/types'

const base = (): Data => ({ tasks: [], events: [], notes: [], projects: [], updatedAt: '2026-01-01T00:00:00Z', settings: { theme: 'x', userName: '', weekStart: 1, autoExcel: false, autoCloud: false } } as unknown as Data)
const tarefa = (id: string, title: string, editadoEm?: string) => ({ id, title, status: 'todo', priority: 'media', createdAt: '2026-01-01', editadoEm }) as Data['tasks'][number]

describe('senha da sincronização', () => {
  it('cifra e decifra com a senha certa', async () => {
    const c = await encryptText('{"a":1}', 'segredo-123'); expect(c.startsWith('KTENC1.')).toBe(true); expect(c).not.toContain('"a"')
    expect(await decryptText(c, 'segredo-123')).toBe('{"a":1}')
  })
  it('senha errada ou faltando dá erro claro', async () => {
    const c = await encryptText('oi', 'certa')
    await expect(decryptText(c, 'errada')).rejects.toThrow(/errada/)
    await expect(decryptText(c)).rejects.toThrow(/senha/)
  })
  it('texto sem cifra passa direto', async () => { expect(await decryptText('{"x":2}', 'tanto faz')).toBe('{"x":2}') })
  it('cofre da página: abre com a senha, recusa a errada', async () => {
    const { cofre } = await cifrar('meu diário', '1234'); expect((await decifrar(cofre, '1234')).texto).toBe('meu diário')
    await expect(decifrar(cofre, '9999')).rejects.toBeTruthy()
  })
})

describe('juntar dados de dois aparelhos', () => {
  it('fica a edição mais recente de cada item e não perde itens novos', () => {
    const a = base(), b = base()
    a.tasks = [tarefa('1', 'antiga', '2026-01-02T10:00:00Z'), tarefa('2', 'só no PC', '2026-01-02T10:00:00Z')]
    b.tasks = [tarefa('1', 'nova', '2026-01-03T10:00:00Z'), tarefa('3', 'só no celular', '2026-01-03T10:00:00Z')]
    const m = mergeData(a, b), t = Object.fromEntries(m.tasks.map(x => [x.id, x.title]))
    expect(t['1']).toBe('nova'); expect(t['2']).toBe('só no PC'); expect(t['3']).toBe('só no celular')
  })
  it('juntar janelas também preserva os dois lados', () => {
    const a = base(), b = base(); a.tasks = [tarefa('x', 'A', '2026-01-02T00:00:00Z')]; b.tasks = [tarefa('y', 'B', '2026-01-02T00:00:00Z')]
    expect(juntarJanelas(a, b).tasks.map(t => t.id).sort()).toEqual(['x', 'y'])
  })
})

describe('saúde e limpeza', () => {
  it('conserta duplicados e referências quebradas', () => {
    const d = base(); d.tasks = [tarefa('1', 'A'), tarefa('1', 'A de novo'), { ...tarefa('2', ''), projectId: 'sumiu', status: 'xx' as never }]
    const r = verificarSaude(d); expect(r.data.tasks).toHaveLength(2); expect(r.data.tasks[1].projectId).toBeUndefined(); expect(r.data.tasks[1].status).toBe('todo'); expect(r.problemas.length).toBeGreaterThan(0)
    expect(verificarSaude(r.data).problemas).toEqual([])
  })
  it('libera a lixeira com mais de 30 dias', () => {
    const d = base(); d.lixeira = [{ kind: 'task', item: tarefa('a', 'velha'), at: '2026-01-01T00:00:00Z' }, { kind: 'task', item: tarefa('b', 'nova'), at: '2026-12-20T00:00:00Z' }]
    const r = liberarEspaco(d, new Date('2026-12-23T00:00:00Z')); expect(r.data.lixeira).toHaveLength(1); expect(r.removidos).toBe(1)
  })
  it('pacote de projeto ida e volta com ids novos', () => {
    const d = base(); d.projects = [{ id: 'p', name: 'Doca', color: '#000' }]; d.tasks = [{ ...tarefa('t1', 'Carregar'), projectId: 'p' }, { ...tarefa('t2', 'Conferir'), projectId: 'p', paiId: 't1' }]
    const txt = JSON.stringify(exportarPacote(d, d.projects[0])), r = importarPacote(d, txt)
    expect(r.nome).toBe('Doca (importado)'); expect(r.n).toBe(2); const novos = r.data.tasks.slice(2)
    expect(novos.every(t => t.projectId !== 'p' && t.id !== 't1' && t.id !== 't2')).toBe(true); expect(novos[1].paiId).toBe(novos[0].id)
    expect(() => importarPacote(d, '{"x":1}')).toThrow(/não é um projeto/)
  })
})
