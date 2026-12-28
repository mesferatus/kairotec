import { test, expect, type Page } from '@playwright/test'

// Avisos na tela: cartão compacto no canto, que fecha no X e espera com o mouse em cima.
const DIA = '2026-06-10'
const dados = () => ({ version: 1, updatedAt: '2026-01-01T00:00:00Z', projects: [], notes: [],
  tasks: [{ id: 't1', title: 'Marcar reuniões para decidir a automação da base', status: 'todo', priority: 'alta', tags: [], createdAt: '2026-01-01' }],
  events: [{ id: 'e1', title: '10h00 | Início Elaboração Dashboard - Programa Contagem Cíclica 2027', date: DIA, start: '10:00', end: '11:00' }],
  settings: { theme: 'cafe', userName: 'Teste', weekStart: 1, autoExcel: false, autoCloud: false, onboarded: true, tourKai: true, novidadesVistas: '9999', noiteDia: DIA, briefDia: DIA, diarioKai: false } })
// hora fixa sem page.clock: o relógio falso trava as animações de saída. O primeiro aviso da Kai (20 s) vem logo.
const abrir = async (page: Page) => {
  await page.addInitScript(([d, agora]) => {
    localStorage.setItem('kairotec:data', JSON.stringify(d)); sessionStorage.setItem('kairotec:splash', '1')
    const Real = Date, dif = new Real(agora as string).getTime() - Real.now()
    window.Date = new Proxy(Real, { construct: (R, a) => a.length ? Reflect.construct(R, a) : new R(R.now() + dif), get: (R, k) => k === 'now' ? () => R.now() + dif : Reflect.get(R, k) })
    const st = window.setTimeout.bind(window)
    window.setTimeout = ((f: TimerHandler, ms?: number, ...x: unknown[]) => st(f, ms === 20000 ? 800 : ms, ...x)) as typeof setTimeout
  }, [dados(), `${DIA}T09:44:00-03:00`] as const)
  await page.goto('/'); await expect(page.locator('.main h1').first()).toBeAttached()
}

test('aviso da Kai é um cartão no canto, sem cobrir a tela', async ({ page, isMobile }) => {
  await abrir(page)
  const aviso = page.locator('.toast', { hasText: 'Tempo livre' })
  await expect(aviso).toBeInViewport({ ratio: 1 })
  const c = (await aviso.boundingBox())!, tela = page.viewportSize()!
  if (!isMobile) { expect(c.width).toBeLessThanOrEqual(380); expect(c.x).toBeGreaterThan(tela.width / 2) }
  else expect(c.width).toBeLessThanOrEqual(tela.width - 24)
  await aviso.getByRole('button', { name: 'Falar com a Kai' }).click()
  await expect(page.locator('.kai-janela')).toBeVisible()
  await expect(aviso).toHaveCount(0)
})

test('fecha no X', async ({ page }) => {
  await abrir(page)
  const aviso = page.locator('.toast', { hasText: 'Tempo livre' })
  await aviso.getByRole('button', { name: 'Fechar aviso' }).click()
  await expect(aviso).toHaveCount(0)
})

test('com o mouse em cima o aviso espera; ao sair, some sozinho', async ({ page, isMobile }) => {
  test.skip(isMobile, 'celular não tem mouse')
  await abrir(page)
  // espera o aviso da Kai: antes dele o atalho pode chegar cedo demais e os cartões ainda se mexem
  await expect(page.locator('.toast', { hasText: 'Tempo livre' })).toBeVisible()
  await page.keyboard.press('Control+z')
  const aviso = page.locator('.toast', { hasText: /Desfeito|Nada para desfazer/ })
  await aviso.hover(); await page.waitForTimeout(5000)
  await expect(aviso).toBeVisible()
  await page.mouse.move(5, 5)
  await expect(aviso).toHaveCount(0, { timeout: 5000 })
})
