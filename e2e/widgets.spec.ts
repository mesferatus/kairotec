import { test, expect, type Page } from '@playwright/test'

// Recibo do dia ("a impressorinha") como widget: no PC pelo app de desktop, no Android pela tela inicial.
const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
const dados = { version: 1, updatedAt: '2026-01-01T00:00:00Z', projects: [], events: [], tasks: [], notes: [],
  settings: { theme: 'cafe', userName: 'Teste', weekStart: 1, autoExcel: false, autoCloud: false, onboarded: true, tourKai: true, novidadesVistas: '9999', noiteDia: hoje, briefDia: hoje, diarioKai: false } }
const abrirWidgets = async (page: Page) => {
  await page.addInitScript(d => { localStorage.setItem('kairotec:data', JSON.stringify(d)); sessionStorage.setItem('kairotec:splash', '1') }, dados)
  await page.goto('/'); await expect(page.locator('.main h1').first()).toBeAttached()
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('kairotec:ir', { detail: 'widgets' })))
  await expect(page.locator('.main h1')).toHaveText('Widgets')
}

test('PC: o recibo é um widget, mostra o papel e muda de tema e de formato', async ({ page }, info) => {
  test.skip(info.project.name !== 'pc')
  await abrirWidgets(page)
  await page.locator('.wd-add').getByRole('button', { name: 'Recibo do dia' }).click()
  await page.locator('.wd-add').getByRole('button', { name: 'Recibo do dia' }).click() // é um só
  await expect(page.locator('.wd-item', { hasText: 'Recibo do dia' })).toHaveCount(1)
  await expect(page.locator('.wd-prev .rc-paper')).toContainText('RESUMO DO DIA')
  await page.getByRole('group', { name: 'Formato do papel' }).getByRole('button', { name: 'Pergaminho' }).click()
  await page.getByRole('group', { name: 'Formato da impressora' }).getByRole('button', { name: 'Gatinho' }).click()
  await page.getByLabel('Tema da impressorinha').selectOption('taro')
  await expect(page.locator('.wd-prev .rc-imp[data-papel="pergaminho"][data-forma="gatinho"]')).toBeVisible()
})

test('Android: Adicionar pede o widget do recibo; APK antigo mostra onde baixar', async ({ page }, info) => {
  test.skip(info.project.name !== 'celular')
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>
    w.pedidos = []; w.androidBridge = { postMessage() { /* sem Android de verdade */ } }
    w.Capacitor = { PluginHeaders: sessionStorage.getItem('apk-antigo') ? [] : [{ name: 'WidgetsCelular', methods: [{ name: 'adicionar', rtype: 'promise' }] }],
      nativePromise: async (_p: string, _m: string, o: { tipo: string }) => { (w.pedidos as string[]).push(o.tipo); return { pediu: true } } }
  })
  await abrirWidgets(page)
  await page.getByRole('button', { name: 'Adicionar Recibo do dia à tela inicial' }).click()
  expect(await page.evaluate(() => (window as unknown as { pedidos: string[] }).pedidos)).toEqual(['recibo'])
  await page.evaluate(() => sessionStorage.setItem('apk-antigo', '1'))
  await abrirWidgets(page)
  await expect(page.getByRole('link', { name: 'Baixar o app novo' })).toBeVisible()
  await expect(page.getByRole('button', { name: /à tela inicial/ })).toHaveCount(0)
})
