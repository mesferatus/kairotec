import { test, expect, type Page } from '@playwright/test'

const T = (id: string, title: string, x: Record<string, unknown> = {}) => ({ id, title, status: 'todo', priority: 'media', tags: [], createdAt: '2026-01-01', ...x })
const base = (hoje: string, tasks: unknown[]) => ({ version: 1, updatedAt: '2026-01-01T00:00:00Z', projects: [], events: [], notes: [], tasks,
  settings: { theme: 'cafe', userName: 'Teste', weekStart: 1, autoExcel: false, autoCloud: false, onboarded: true, tourKai: true, novidadesVistas: '9999', noiteDia: hoje, briefDia: hoje, diarioKai: false, clima: false } })
const abrir = async (page: Page, d: unknown, tela: string) => {
  await page.addInitScript(d => { localStorage.setItem('kairotec:data', JSON.stringify(d)); sessionStorage.setItem('kairotec:splash', '1') }, d)
  await page.goto('/'); await expect(page.locator('.main h1').first()).toBeAttached()
  await page.evaluate(v => window.dispatchEvent(new CustomEvent('kairotec:ir', { detail: v })), tela); await page.waitForTimeout(600)
}
const guardado = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('kairotec:data')!))
const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })

test('às 21h30 ainda é hoje: nada atrasado e o resumo do dia não se repete', async ({ page, isMobile }) => {
  test.skip(isMobile, 'o número de atrasadas fica no menu do PC')
  await page.clock.install({ time: new Date('2026-12-30T21:30:00-03:00') })
  await abrir(page, base('2026-12-30', [T('a', 'Entregar hoje', { due: '2026-12-30' })]), 'entregas')
  await page.clock.runFor(5000)
  await expect(page.locator('.side').getByRole('button', { name: /Entregas/ })).not.toContainText('1')
  await expect(page.locator('.toast', { hasText: 'Resumo do dia' })).toHaveCount(0)
  expect((await guardado(page)).settings.briefDia).toBe('2026-12-30')
})

test('Desfazer volta só a tarefa apagada', async ({ page, isMobile }) => {
  test.skip(isMobile, 'usa o botão direito')
  await abrir(page, base(hoje, [T('a', 'Apagar esta'), T('b', 'Concluir esta')]), 'entregas')
  await page.locator('.tcard[data-task="a"]').click({ button: 'right' })
  await page.getByText('Apagar', { exact: false }).last().click()
  await expect(page.locator('.tcard[data-task="a"]')).toHaveCount(0)
  await page.locator('.tcard[data-task="b"]').getByRole('button', { name: 'Concluir' }).click()
  await page.locator('.toast', { hasText: 'lixeira' }).getByRole('button', { name: 'Desfazer' }).click()
  await expect(page.locator('.tcard[data-task="a"]')).toBeVisible()
  await expect(page.locator('.col[data-status="done"] .tcard[data-task="b"]')).toBeVisible()
})

test('coluna cheia aparece aos poucos e chega até a última', async ({ page }) => {
  await abrir(page, base(hoje, Array.from({ length: 120 }, (_, i) => T('t' + i, `Tarefa ${i}`, { due: `2027-01-01` }))), 'entregas')
  const col = page.locator('.col[data-status="todo"]')
  expect(await col.locator('.tcard').count()).toBeLessThan(80)
  await expect(col.locator('.col-h')).toContainText('120')
  await expect.poll(async () => { await col.locator('.scroll').evaluate(e => e.scrollTo({ top: e.scrollHeight, behavior: 'instant' })); return col.locator('.tcard').count() }).toBe(120)
})

test('celular: botões do cartão com área de toque de pelo menos 40 px e filtros inteiros', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'só no celular')
  await page.setViewportSize({ width: 360, height: 740 })
  await abrir(page, base(hoje, [T('a', 'Uma tarefa')]), 'entregas')
  for (const nome of ['Concluir', 'Iniciar foco (pomodoro 25 min)']) {
    const b = page.locator('.tcard').getByRole('button', { name: nome }), r = (await b.boundingBox())!
    const ok = await b.evaluate((el, [x, y]) => [[-19, 0], [19, 0], [0, -19], [0, 19]].every(([a, c]) => el.contains(document.elementFromPoint(x + a, y + c))), [r.x + r.width / 2, r.y + r.height / 2])
    expect(ok, nome).toBe(true)
  }
  const m = await page.evaluate(() => {
    const s = document.querySelector<HTMLSelectElement>('.board-proj')!, cs = getComputedStyle(s), c = document.createElement('canvas').getContext('2d')!; c.font = cs.font
    const seg = document.querySelector('.head .seg')!
    return { texto: c.measureText('Todos os projetos').width, cabe: s.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 16, seg: seg.scrollWidth - seg.clientWidth, fim: Math.max(...Array.from(document.querySelectorAll('.head button, .head input, .head select'), e => e.getBoundingClientRect().right)) }
  })
  expect(m.cabe).toBeGreaterThanOrEqual(m.texto); expect(m.seg).toBeLessThanOrEqual(1); expect(m.fim).toBeLessThanOrEqual(361)
})

test('celular: um aviso novo não esconde o Desfazer', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'no PC cabem três avisos')
  // sem briefDia: o Resumo do dia aparece sozinho poucos segundos depois de abrir
  const d = base(hoje, [T('a', 'Apagar esta', { due: hoje })])
  await abrir(page, { ...d, settings: { ...d.settings, briefDia: undefined } }, 'entregas')
  await page.locator('.tcard[data-task="a"]').click({ button: 'right' })
  await page.getByText('Apagar', { exact: false }).last().click()
  const desfazer = page.locator('.toast', { hasText: 'lixeira' }).getByRole('button', { name: 'Desfazer' })
  await expect(page.locator('.toast', { hasText: 'Resumo do dia' })).toBeInViewport({ ratio: 1 })
  if (process.env.PRINT) await page.screenshot({ path: process.env.PRINT })
  await desfazer.click()
  await expect(page.locator('.tcard[data-task="a"]')).toBeVisible()
})
