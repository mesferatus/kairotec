import { test, expect, type Page } from '@playwright/test'

// Carta do dia, temas favoritos, tema surpresa e o espaço dos textos em Entregas e no Início.
const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
const abre = async (page: Page, extra: object = {}, tasks: object[] = []) => {
  const dados = { version: 1, updatedAt: '2026-01-01T00:00:00Z', projects: [], notes: [], events: [], tasks,
    settings: { theme: 'cafe', userName: 'Teste', weekStart: 1, autoExcel: false, autoCloud: false, onboarded: true, tourKai: true, novidadesVistas: '9999', noiteDia: hoje, briefDia: hoje, ...extra } }
  await page.addInitScript(d => { if (!localStorage.getItem('kairotec:data')) localStorage.setItem('kairotec:data', JSON.stringify(d)); sessionStorage.setItem('kairotec:splash', '1') }, dados)
  await page.goto('/'); await page.waitForTimeout(800)
}
const ir = (page: Page, v: string) => page.evaluate(d => { window.dispatchEvent(new CustomEvent('kairotec:ir', { detail: d })) }, v)
const tema = (page: Page) => page.evaluate(() => document.documentElement.dataset.theme)

test('carta do dia abre pelo Início e fecha com Esc', async ({ page }) => {
  await abre(page)
  await page.getByRole('button', { name: 'Carta do dia' }).click()
  const carta = page.getByRole('dialog', { name: /^Carta do dia/ })
  await expect(carta.getByText('Para hoje')).toBeVisible()
  await expect(carta).toBeInViewport({ ratio: 1 })
  await page.keyboard.press('Escape'); await expect(carta).toHaveCount(0)
})

test('favorito vai para o topo e o tema surpresa sorteia entre eles', async ({ page }) => {
  await abre(page, { theme: 'taro', temasFav: ['cafe'] })
  await ir(page, 'ajustes'); await page.getByText('Aparência').first().click()
  await page.getByText('Escolher tema').click()
  await page.getByRole('button', { name: 'Tarô: favorito' }).first().click()
  await expect(page.locator('.pasta-tema').first().locator('.tsw')).toHaveCount(2)
  await page.getByRole('button', { name: 'Tema surpresa' }).click()
  await expect.poll(() => tema(page)).toBe('cafe')
})

test('tema surpresa troca no dia seguinte e respeita os favoritos', async ({ page }) => {
  await abre(page, { theme: 'kai', temasFav: ['taro', 'oceano'], temaSurpresa: '2026-01-01' })
  await expect.poll(() => tema(page)).toMatch(/^(taro|oceano)$/)
})

test('PC: Entregas e Início sem texto espremido', async ({ page, isMobile }) => {
  test.skip(isMobile, 'medidas do PC')
  await page.setViewportSize({ width: 1280, height: 752 })
  await abre(page, {}, Array.from({ length: 9 }, (_, i) => ({ id: `t${i}`, title: 'Revisar indicadores do painel de inbound', status: 'todo', priority: 'media', tags: [], createdAt: '2026-01-01', due: hoje, estimate: 2 })))
  const corte = await page.evaluate(() => {
    const etq = document.querySelector('.tl-t')!, bola = document.querySelector('.tl-d')!.getBoundingClientRect(), r = document.createRange(); r.selectNodeContents(etq)
    const lista = document.querySelector('.dash .scroll:has(> .list-row)')!, base = lista.getBoundingClientRect().bottom
    const cortadas = Array.from(lista.querySelectorAll('.list-row')).map(x => x.getBoundingClientRect()).filter(x => x.top < base - 1 && x.bottom > base + 1).length
    const rec = document.querySelector('.side-recolher')!.getBoundingClientRect(), fala = document.querySelector('.kai-tip')!.getBoundingClientRect()
    return { folga: bola.left - r.getBoundingClientRect().right, cortadas, menu: fala.top - rec.bottom }
  })
  expect(corte.folga).toBeGreaterThan(3); expect(corte.cortadas).toBe(0); expect(corte.menu).toBeGreaterThanOrEqual(0)
  await ir(page, 'entregas')
  const t = page.locator('.tcard .t').first(); await expect(t).toBeVisible()
  expect((await t.boundingBox())!.width).toBeGreaterThan(115)
})
