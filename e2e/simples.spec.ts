import { test, expect, type Page } from '@playwright/test'

// App simplificado: o que saiu da vista continua a um ou dois toques.
const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
const base = { version: 1, updatedAt: '2026-01-01T00:00:00Z', projects: [{ id: 'p1', name: 'BI Logística', color: '#e6a87c' }], events: [],
  tasks: Array.from({ length: 9 }, (_, i) => ({ id: 't' + i, title: `Tarefa ${i}`, status: 'todo', priority: 'media', tags: i ? [] : ['doca'], createdAt: '2026-01-01', due: hoje, projectId: 'p1' })),
  notes: [{ id: 'n1', title: 'Ata', icon: '📄', body: 'Texto', folder: 'Geral', tags: [], updatedAt: '2026-01-01T00:00:00Z' }],
  settings: { theme: 'cafe', userName: 'Teste', weekStart: 1, autoExcel: false, autoCloud: false, onboarded: true, tourKai: true, novidadesVistas: '9999', noiteDia: hoje, briefDia: hoje, diarioKai: false } }
const abrir = async (page: Page, tela: string, settings: object = {}) => {
  await page.addInitScript(d => { localStorage.setItem('kairotec:data', JSON.stringify(d)); sessionStorage.setItem('kairotec:splash', '1') }, { ...base, settings: { ...base.settings, ...settings } })
  await page.goto('/'); await expect(page.locator('.main h1').first()).toBeAttached(); await ir(page, tela)
}
const ir = async (page: Page, tela: string) => { await page.evaluate(v => window.dispatchEvent(new CustomEvent('kairotec:ir', { detail: v })), tela); await page.waitForTimeout(500) }

test('Rotinas é aba da Kai e Widgets abre por Ajustes', async ({ page }) => {
  await abrir(page, 'assistente')
  const abas = page.locator('.head .seg')
  await abas.getByRole('button', { name: 'Rotinas' }).click()
  await expect(page.locator('.main h1')).toHaveText('Rotinas')
  await abas.getByRole('button', { name: 'Configurar' }).click()
  await expect(page.locator('.ai-conf')).toBeVisible()
  await ir(page, 'ajustes')
  await page.locator('.sec-h', { hasText: 'Widgets do PC' }).click()
  await expect(page.locator('.main h1')).toHaveText('Widgets')
})

test('Entregas: o menu ⋯ filtra por etiqueta e abre Pessoas', async ({ page }) => {
  await abrir(page, 'entregas')
  await page.getByRole('button', { name: 'Mais de Entregas' }).click()
  const menu = page.getByRole('dialog', { name: 'Mais de Entregas' })
  await expect(menu).toBeInViewport({ ratio: 1 })
  await menu.getByLabel('Filtrar por etiqueta').selectOption('doca')
  await expect(menu).toHaveCount(0)
  await expect(page.locator('.tcard')).toHaveCount(1)
  await page.getByTitle('Tirar o filtro de etiqueta').click()
  await expect(page.locator('.tcard')).toHaveCount(9)
  await page.getByRole('button', { name: 'Mais de Entregas' }).click()
  await page.keyboard.press('Escape'); await expect(menu).toHaveCount(0)
  await page.getByRole('button', { name: 'Mais de Entregas' }).click()
  await menu.getByRole('button', { name: /Pessoas/ }).click()
  await expect(page.locator('.modal').first()).toBeVisible()
})

test('Início: gráficos começam desligados e voltam em Organizar cartões', async ({ page }) => {
  await abrir(page, 'inicio')
  await expect(page.locator('.dash')).not.toContainText('Burndown')
  await page.getByRole('button', { name: 'Mais do Início' }).click()
  await page.getByRole('button', { name: 'Organizar cartões' }).click()
  await page.getByLabel('Mostrar Gráfico: burndown').check()
  await expect(page.locator('.dash')).toContainText('Burndown')
})

test('Início: quem já tinha organizado os cartões continua vendo os gráficos', async ({ page }) => {
  await abrir(page, 'inicio', { ordemInicio: ['burn', 'continuar', 'risco', 'ritmo'] })
  await expect(page.locator('.dash')).toContainText('Burndown')
  await expect(page.locator('.dash')).toContainText('Ritmo de entregas')
})

test('Ajustes: a busca abre a parte recolhida onde a opção está', async ({ page }) => {
  await abrir(page, 'ajustes')
  for (const nome of ['Fonte para dislexia', 'Kai reage ao clima do dia', 'Não perturbe durante reuniões', 'Diagnóstico', 'OneDrive e Excel', 'Restaurar só uma parte', 'Modo convidado', 'Feriados e horário da Alemanha', 'Lugares', 'Pomodoro']) {
    await page.getByLabel('Buscar nos ajustes').fill(nome)
    await page.getByRole('option', { name: nome }).first().click()
    await expect(page.locator('.aj-achado', { hasText: nome }), nome).toBeVisible()
  }
})

test('Ajustes: Outlook e Google Agenda aparecem só em Conexões; relatório da semana num menu', async ({ page }) => {
  await abrir(page, 'ajustes')
  await page.locator('.sec-h', { hasText: 'Sincronizar e nuvem' }).click()
  await expect(page.locator('.sec-in')).toContainText('Tenho um código')
  await expect(page.locator('.sec-in')).not.toContainText('Google Agenda')
  await ir(page, 'inicio')
  await page.getByRole('button', { name: 'Mais do Início' }).click()
  await expect(page.getByRole('button', { name: 'Copiar relatório da semana' })).toBeInViewport({ ratio: 1 })
})

test('tarefa: só o essencial à vista; o que foi preenchido em Mais opções aparece ao abrir de novo', async ({ page }) => {
  await abrir(page, 'entregas')
  await page.getByRole('button', { name: 'Nova tarefa em A fazer' }).click()
  const m = page.locator('.modal')
  await m.getByRole('button', { name: 'Mais detalhes' }).click()
  await expect(m).toHaveCount(1)
  await expect(m.getByText('Prioridade', { exact: true })).toBeVisible()
  await expect(m.getByText('Etiquetas', { exact: true })).toBeHidden()
  await m.locator('input').first().fill('Conferir doca')
  await m.getByText('Mais opções').click()
  await m.getByLabel('Etiquetas').pressSequentially('bi, doca')
  await m.getByLabel('Repetir').selectOption({ label: 'Toda semana' })
  await m.getByRole('button', { name: 'Salvar' }).click()
  await page.locator('.tcard', { hasText: 'Conferir doca' }).locator('.t').click()
  await expect(m.getByLabel('Etiquetas')).toBeVisible()
  await expect(m.getByLabel('Etiquetas')).toHaveValue(/bi, ?doca/)
  await expect(m.getByLabel('Repetir')).toBeVisible()
})
