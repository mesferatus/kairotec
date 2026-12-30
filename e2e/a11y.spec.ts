import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

// Checagem automática de acessibilidade (axe): falha em problemas graves ou críticos
// (botão sem nome, campo sem rótulo, contraste ruim…) nas telas principais e em todos os temas.
const inicial = (theme: string) => ({ version: 1, updatedAt: '2026-01-01T00:00:00Z', projects: [{ id: 'p1', name: 'Projeto E2E', color: '#e6a87c' }],
  tasks: [{ id: 't1', title: 'Tarefa de exemplo', status: 'todo', priority: 'alta', tags: [], createdAt: '2026-01-01', projectId: 'p1' }], events: [], notes: [],
  settings: { theme, userName: 'Teste', weekStart: 1, autoExcel: false, autoCloud: false, onboarded: true, tourKai: true, novidadesVistas: '9999' } })

const abrir = async (page: Page, theme = 'cafe') => {
  await page.addInitScript(d => { localStorage.setItem('kairotec:data', JSON.stringify(d)); sessionStorage.setItem('kairotec:splash', '1') }, inicial(theme))
  await page.goto('/')
  await expect(page.getByText(/entregas/i).first()).toBeVisible()
  await page.waitForTimeout(600)
}
const ir = async (page: Page, v: string) => { await page.evaluate(v => window.dispatchEvent(new CustomEvent('kairotec:ir', { detail: v })), v); await page.waitForTimeout(700) }
const graves = async (page: Page) => {
  // a mascote e os desenhos decorativos animam; o que importa é o conteúdo
  const r = await new AxeBuilder({ page }).disableRules(['region', 'page-has-heading-one', 'landmark-one-main']).analyze()
  return r.violations.filter(v => v.impact === 'serious' || v.impact === 'critical').map(v => `${v.id}: ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ')}`)
}

test('telas principais sem problemas graves de acessibilidade', async ({ page }) => {
  await abrir(page)
  const achados: string[] = []
  for (const v of ['inicio', 'calendario', 'entregas', 'notas', 'assistente', 'ideias', 'bemestar', 'insights', 'rotinas', 'widgets', 'diario', 'ajustes']) {
    await ir(page, v)
    achados.push(...(await graves(page)).map(x => `${v} · ${x}`))
  }
  expect(achados).toEqual([])
})

const TEMAS = ['kai', 'cafe', 'vinho', 'oliva', 'noite', 'creme', 'morango', 'nuvem', 'jardim', 'lavanda', 'bruxinha', 'gotico', 'abobora', 'menta', 'oceano', 'sakura', 'meianoite', 'aurora', 'grafite', 'floresta', 'cereja', 'ambar', 'galaxia', 'neon', 'chocolate', 'petroleo', 'vulcao', 'uva', 'pessego', 'limao', 'ceu', 'areia', 'algodao', 'coral', 'papel', 'matcha', 'contraste', 'show', 'praia', 'festa', 'escritorio', 'realeza', 'espaco', 'primavera', 'cozinha', 'magia', 'atelie',
  'pirata', 'faroeste', 'misterio', 'sereia', 'fada', 'ninja', 'viking', 'colmeia', 'gatinho', 'jurassico', 'lagoa', 'formatura', 'clinica', 'arcade', 'anjo', 'unicornio', 'heroina', 'brasil', 'chuva', 'bambu',
  'taro', 'cristais', 'eclipse', 'oraculo', 'fenix', 'dragao', 'bosque', 'zodiaco', 'kitsune', 'fantasma', 'alquimia', 'mariposa']
for (const tema of TEMAS) {
  test(`contraste no tema ${tema}`, async ({ page }) => {
    await abrir(page, tema)
    const achados: string[] = []
    for (const v of ['inicio', 'entregas']) { await ir(page, v); achados.push(...(await graves(page)).map(x => `${v} · ${x}`)) }
    expect(achados).toEqual([])
  })
}
