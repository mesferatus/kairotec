import { test, expect, type Page } from '@playwright/test'

// Diário: uma tela só, aberta pelo Início; as páginas antigas do caderno vão para lá.
const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }), br = hoje.split('-').reverse().join('/')
const dados = { version: 1, updatedAt: '2026-01-01T00:00:00Z', projects: [], events: [],
  tasks: [{ id: 't1', title: 'Fechar o frete', status: 'done', priority: 'media', tags: [], createdAt: '2026-01-01', doneAt: hoje }],
  notes: [
    { id: 'a', title: 'Ata', icon: '📄', body: 'Texto', folder: 'Geral', tags: [], updatedAt: '2026-01-01T00:00:00Z' },
    { id: 'p', title: `Diário · ${br}`, icon: '📔', body: '**O que rolou hoje:**\n- Conheci a doca nova', folder: 'Geral', pasta: 'pd', tags: [], updatedAt: hoje + 'T12:00:00Z' },
    { id: 'k', title: 'Diário da Kai', icon: '💛', diarioKai: hoje.slice(0, 7), locked: true, body: '_oi_', folder: 'Geral', pasta: 'pd', tags: [], updatedAt: hoje + 'T12:00:00Z' }],
  settings: { theme: 'cafe', userName: 'Teste', weekStart: 1, autoExcel: false, autoCloud: false, onboarded: true, tourKai: true, novidadesVistas: '9999', noiteDia: hoje, briefDia: hoje, pastasNotas: [{ id: 'pd', nome: 'Diário' }] } }
const abrir = async (page: Page) => {
  await page.addInitScript(d => { if (!localStorage.getItem('kairotec:data')) localStorage.setItem('kairotec:data', JSON.stringify(d)); sessionStorage.setItem('kairotec:splash', '1') }, dados)
  await page.goto('/'); await expect(page.locator('.main h1').first()).toBeAttached()
}

test('o ícone do Início abre o diário, com as páginas antigas dentro dele', async ({ page }) => {
  await abrir(page)
  await expect(page.locator('.toast', { hasText: 'num lugar só' })).toBeVisible()
  await page.getByRole('button', { name: 'Diário', exact: true }).click()
  await expect(page.locator('.main h1')).toHaveText('Diário')
  const dia = page.locator('.di-dia').first()
  await expect(dia.locator('.di-kai')).toContainText('Fechar o frete')
  await expect(dia.locator('textarea')).toHaveValue(/Conheci a doca nova/)
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('kairotec:ir', { detail: 'notas' })))
  await expect(page.locator('.titem', { hasText: 'Ata' })).toHaveCount(1)
  await expect(page.locator('.titem', { hasText: 'Diário' })).toHaveCount(0)
})

test('escreve, marca o humor, acha na busca e continua lá ao voltar', async ({ page }) => {
  await abrir(page)
  await page.getByRole('button', { name: 'Diário', exact: true }).click()
  const txt = page.locator('.di-dia textarea').first()
  await expect(txt).toHaveValue(/doca nova/)
  await txt.fill('Almoço com a equipe')
  await page.getByRole('button', { name: 'Ótimo', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Ótimo', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('kairotec:ir', { detail: 'inicio' })))
  await expect(page.locator('.pl-h')).toBeVisible()
  await page.getByRole('button', { name: 'Diário', exact: true }).click()
  await expect(page.locator('.di-dia textarea').first()).toHaveValue('Almoço com a equipe')
  await page.getByLabel('Buscar no diário').fill('almoco equipe')
  await expect(page.locator('.di-dia')).toHaveCount(1)
  await page.getByLabel('Buscar no diário').fill('girafa')
  await expect(page.locator('.di-dia')).toHaveCount(0)
})

test('os dias não ficam um por cima do outro e os botões do Início ficam alinhados', async ({ page, isMobile }) => {
  const muitos = { ...dados, diarioDias: Array.from({ length: 20 }, (_, i) => ({ id: `2026-01-${String(i + 1).padStart(2, '0')}`, texto: 'Escrevi bastante neste dia. '.repeat(8), editadoEm: '1' })) }
  await page.addInitScript(d => { localStorage.setItem('kairotec:data', JSON.stringify(d)); sessionStorage.setItem('kairotec:splash', '1') }, muitos)
  await page.goto('/')
  // Diário e Recibo: alinhados, do mesmo tamanho no celular e com respiro entre eles
  await expect(page.locator('.rc-open')).toHaveCount(2)
  const [d, r] = await Promise.all((await page.locator('.rc-open').all()).map(async b => (await b.boundingBox())!))
  expect(Math.abs(d.y - r.y)).toBeLessThan(2); expect(d.height).toBeLessThan(48); expect(r.x - d.x - d.width).toBeGreaterThan(8)
  if (isMobile) expect(Math.abs(d.width - r.width)).toBeLessThan(2)
  await page.getByRole('button', { name: 'Diário', exact: true }).click()
  await page.getByLabel('Buscar no diário').fill('escrevi bastante')
  await expect(page.locator('.di-dia')).toHaveCount(20)
  const vazando = await page.locator('.di-dia').evaluateAll(es => es.filter(e => e.scrollHeight > e.clientHeight + 2).length)
  expect(vazando).toBe(0)
})
