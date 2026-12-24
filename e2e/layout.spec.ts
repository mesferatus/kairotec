import { test, expect } from '@playwright/test'

// Layout: abre todas as telas (PC e celular) e confere que nada vaza para os lados
// e que, no PC, as telas fixas não rolam a página inteira.
const T = (id: string, title: string, x: Record<string, unknown> = {}) => ({ id, title, status: 'todo', priority: 'media', tags: [], createdAt: '2026-01-01', ...x })
const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
const dados = { version: 1, updatedAt: '2026-01-01T00:00:00Z',
  projects: [{ id: 'p1', name: 'BI Logística com um nome bem comprido para testar', color: '#e6a87c' }],
  tasks: Array.from({ length: 14 }, (_, i) => T('t' + i, `Tarefa número ${i} com título longo para ver se quebra a linha certinho`, { projectId: 'p1', due: hoje, status: ['todo', 'doing', 'review', 'done'][i % 4] })),
  events: [{ id: 'e1', title: 'Reunião de alinhamento semanal com fornecedores', date: hoje, start: '09:00', end: '10:00' }],
  notes: [{ id: 'n1', title: 'Página de teste', icon: '📄', body: 'Texto', folder: 'Geral', tags: [], updatedAt: '2026-01-01T00:00:00Z' }],
  settings: { theme: 'cafe', userName: 'Teste', weekStart: 1, autoExcel: false, autoCloud: false, onboarded: true, tourKai: true, novidadesVistas: '9999', noiteDia: hoje } }
const TELAS = ['inicio', 'calendario', 'entregas', 'notas', 'assistente', 'ideias', 'bemestar', 'insights', 'rotinas', 'widgets', 'diario', 'ajustes']
const FIXAS = ['inicio', 'insights', 'widgets', 'diario', 'ajustes']

test('nenhuma tela vaza para os lados', async ({ page, isMobile }) => {
  const erros: string[] = []; page.on('pageerror', e => erros.push(e.message))
  await page.addInitScript(d => { localStorage.setItem('kairotec:data', JSON.stringify(d)); sessionStorage.setItem('kairotec:splash', '1') }, dados)
  await page.goto('/'); await page.waitForTimeout(800)
  for (const v of TELAS) {
    await page.evaluate(v => window.dispatchEvent(new CustomEvent('kairotec:ir', { detail: v })), v)
    await page.waitForTimeout(700)
    const m = await page.evaluate(() => ({ larg: document.documentElement.scrollWidth, tela: innerWidth, alt: document.documentElement.scrollHeight, altTela: innerHeight }))
    expect(m.larg, `tela ${v}: conteúdo mais largo que a tela`).toBeLessThanOrEqual(m.tela + 1)
    if (!isMobile && FIXAS.includes(v)) expect(m.alt, `tela ${v}: no PC a página não deveria rolar`).toBeLessThanOrEqual(m.altTela + 2)
  }
  expect(erros).toEqual([])
})
