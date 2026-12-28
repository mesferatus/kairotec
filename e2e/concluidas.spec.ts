import { test, expect, type Page } from '@playwright/test'

// Ocultar concluídas: uma escolha só, que vale em Entregas e no mês do Calendário.
const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
const tarefa = (id: string, title: string, status: string) => ({ id, title, status, priority: 'media', tags: [], createdAt: '2026-01-01', start: hoje, due: hoje, projectId: 'p1', ...(status === 'done' ? { doneAt: hoje } : {}) })
const base = { version: 1, updatedAt: '2026-01-01T00:00:00Z', projects: [{ id: 'p1', name: 'BI Logística', color: '#e6a87c' }], events: [], notes: [],
  tasks: [tarefa('a1', 'Aberta um', 'todo'), tarefa('a2', 'Aberta dois', 'doing'), tarefa('f1', 'Feita um', 'done')],
  settings: { theme: 'cafe', userName: 'Teste', weekStart: 1, autoExcel: false, autoCloud: false, onboarded: true, tourKai: true, novidadesVistas: '9999', noiteDia: hoje, briefDia: hoje, diarioKai: false } }
const ir = async (page: Page, tela: string) => { await page.evaluate(v => window.dispatchEvent(new CustomEvent('kairotec:ir', { detail: v })), tela); await page.waitForTimeout(500) }
const abrir = async (page: Page, tela: string) => {
  await page.addInitScript(d => { localStorage.setItem('kairotec:data', JSON.stringify(d)); sessionStorage.setItem('kairotec:splash', '1') }, base)
  await page.goto('/'); await expect(page.locator('.main h1').first()).toBeAttached(); await ir(page, tela)
}

test('Quadro: o olho da coluna Concluído oculta e mostra', async ({ page, isMobile }) => {
  await abrir(page, 'entregas')
  if (isMobile) await page.locator('[data-col-aba="done"]').click()
  const col = page.locator('.col[data-status="done"]')
  await expect(col.locator('.tcard')).toHaveCount(1)
  await col.getByRole('button', { name: 'Ocultar concluídas' }).click()
  await expect(page.locator('.tcard')).toHaveCount(2)
  await expect(col.locator('.col-h')).toContainText('1')
  if (!isMobile) {
    expect((await col.boundingBox())!.width).toBeLessThan(60)
    // a faixa ainda recebe cartões
    await page.locator('.tcard[data-task="a1"]').dragTo(col)
    await expect(page.locator('.tcard')).toHaveCount(1)
    await expect(col.locator('.col-h')).toContainText('2')
  }
  await col.getByRole('button', { name: isMobile ? 'Mostrar' : 'Mostrar concluídas' }).first().click()
  await expect(page.locator('.tcard')).toHaveCount(3)
})

test('a escolha vale na Tabela, nos Projetos e no Calendário', async ({ page }) => {
  await abrir(page, 'entregas')
  await page.getByRole('button', { name: 'Mais de Entregas' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Ocultar concluídas' }).click()
  const seg = page.locator('.head .seg').last()
  await seg.getByRole('button', { name: 'Tabela' }).click()
  await expect(page.getByText('Aberta um')).toBeVisible()
  await expect(page.getByText('Feita um')).toHaveCount(0)
  await seg.getByRole('button', { name: 'Projetos' }).click()
  await expect(page.locator('.prj-task')).toHaveCount(2)
  await page.getByRole('button', { name: 'Mostrar concluídas (1)' }).click()
  await expect(page.locator('.prj-task')).toHaveCount(3)
  await page.getByRole('button', { name: 'Ocultar concluídas' }).click()
  // o mês mostra só duas entregas por dia: a outra aberta sai do caminho
  await page.locator('.prj-task', { hasText: 'Aberta dois' }).getByRole('button').first().click()
  await expect(page.locator('.prj-task')).toHaveCount(1)
  await ir(page, 'calendario')
  await page.locator('.head').getByRole('button', { name: 'Mês', exact: true }).click()
  await expect(page.locator('.main').getByText('Aberta um')).toBeVisible()
  await expect(page.locator('.main').getByText(/Feita um|Aberta dois/)).toHaveCount(0)
  await page.getByRole('button', { name: 'Mais do calendário' }).click()
  await page.getByRole('button', { name: 'Mostrar concluídas' }).click()
  await expect(page.locator('.main').getByText('Aberta dois')).toHaveCount(1)
})
