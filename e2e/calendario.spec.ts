import { test, expect } from '@playwright/test'

// Calendário: menu do botão direito (no celular, segurar) para apagar evento e entrega.
const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
const dados = { version: 1, updatedAt: '2026-01-01T00:00:00Z', projects: [], notes: [],
  tasks: [{ id: 't1', title: 'Entrega teste', status: 'todo', priority: 'media', tags: [], createdAt: '2026-01-01', due: hoje }],
  events: [
    { id: 'e1', title: 'Reunião única', date: hoje, start: '09:00', end: '10:00' },
    // semanal começando hoje: cobre também apagar o primeiro dia da série
    { id: 'e2', title: 'Almoço', date: hoje, start: '12:00', end: '13:00', repeat: 'semanal' }],
  settings: { theme: 'cafe', userName: 'Teste', weekStart: 1, autoExcel: false, autoCloud: false, onboarded: true, tourKai: true, novidadesVistas: '9999', noiteDia: hoje, briefDia: hoje } }

for (const modo of ['mes', 'lista'] as const) test(`botão direito apaga no calendário (${modo})`, async ({ page, isMobile }) => {
  await page.addInitScript(([d, m]) => { localStorage.setItem('kairotec:data', JSON.stringify(d)); localStorage.setItem('kairotec:cal', m as string); sessionStorage.setItem('kairotec:splash', '1') }, [dados, modo] as const)
  await page.goto('/'); await page.waitForTimeout(800)
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('kairotec:ir', { detail: 'calendario' })))
  const itens = page.locator(modo === 'lista' ? '.cl-it' : isMobile ? '.mday-list .list-row' : 'td .it')
  const menu = page.getByRole('menu')
  const almoco = itens.filter({ hasText: 'Almoço' })
  await expect(almoco.first()).toBeVisible()
  const antes = await almoco.count()

  await itens.filter({ hasText: 'Reunião única' }).click({ button: 'right' })
  await menu.getByRole('menuitem', { name: 'Apagar' }).click()
  await expect(itens.filter({ hasText: 'Reunião única' })).toHaveCount(0)

  await almoco.first().click({ button: 'right' })
  await page.waitForTimeout(250)
  if (process.env.PRINT) await page.screenshot({ path: `${process.env.PRINT}-${modo}-${isMobile ? 'celular' : 'pc'}.png` })
  await menu.getByRole('menuitem', { name: 'Apagar só este dia' }).click()
  await expect(almoco).toHaveCount(antes - 1)
  await page.getByRole('button', { name: 'Desfazer' }).last().click()
  await expect(almoco).toHaveCount(antes)
  await almoco.first().click({ button: 'right' })
  await menu.getByRole('menuitem', { name: 'Apagar todos os dias' }).click()
  await expect(almoco).toHaveCount(0)

  await itens.filter({ hasText: 'Entrega teste' }).click({ button: 'right' })
  await expect(menu.getByRole('menuitem', { name: 'Apagar' })).toBeInViewport({ ratio: 1 })
  await menu.getByRole('menuitem', { name: 'Apagar' }).click()
  await expect(itens.filter({ hasText: 'Entrega teste' })).toHaveCount(0)
})
