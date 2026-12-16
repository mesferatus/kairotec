import { test, expect, type Page } from '@playwright/test'

// Começa com um usuário que já passou pela boas-vindas, sem dados, para os testes não dependerem do exemplo.
const inicial = { version: 1, updatedAt: '2026-01-01T00:00:00Z', projects: [{ id: 'p1', name: 'Projeto E2E', color: '#e6a87c' }], tasks: [], events: [], notes: [],
  settings: { theme: 'cafe', userName: 'Teste', weekStart: 1, autoExcel: false, autoCloud: false, onboarded: true, tourKai: true, novidadesVistas: '9999' } }

let erros: string[] = []
test.beforeEach(async ({ page }) => {
  erros = []
  page.on('pageerror', e => erros.push(e.message))
  page.on('console', m => { if (m.type() === 'error' && /Content Security Policy/i.test(m.text())) erros.push(m.text()) })
  await page.addInitScript(d => { if (!localStorage.getItem('kairotec:data')) localStorage.setItem('kairotec:data', JSON.stringify(d)); sessionStorage.setItem('kairotec:splash', '1') }, inicial)
  await page.goto('/')
  // espera o app terminar de abrir (a tela inicial mostra o resumo de entregas)
  await expect(page.getByText(/entregas/i).first()).toBeVisible()
  await page.waitForTimeout(500)
})
test.afterEach(() => { expect(erros, 'erros de JavaScript na página').toEqual([]) })

const criar = async (page: Page, texto: string, aba?: 'Evento' | 'Nota') => {
  await page.keyboard.press('n')
  const dlg = page.getByRole('dialog', { name: 'Criar' })
  await expect(dlg).toBeVisible()
  if (aba) await dlg.getByText(aba, { exact: true }).click()
  const campo = dlg.locator('textarea, input:not([type]), input[type=text]').first()
  await campo.click()
  await campo.pressSequentially(texto)
  await page.keyboard.press('Enter')
  await expect(dlg).toBeHidden()
}
const salvo = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('kairotec:data') ?? '{}'))

test('abre o app e todas as telas sem erro', async ({ page, isMobile }) => {
  test.skip(isMobile, 'no celular as telas são trocadas por gesto')
  for (const k of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0']) {
    await page.keyboard.press(`Alt+${k}`)
    await page.waitForTimeout(300)
  }
  await expect(page.locator('body')).not.toBeEmpty()
})

test('cria uma tarefa por texto natural e ela continua lá depois de recarregar', async ({ page }) => {
  await criar(page, 'Entregar relatório E2E sexta !alta ~3h')
  await expect.poll(async () => (await salvo(page)).tasks?.map((t: { title: string }) => t.title)).toContain('Entregar relatório E2E')
  const t = (await salvo(page)).tasks.find((x: { title: string }) => x.title === 'Entregar relatório E2E')
  expect(t.priority).toBe('alta')
  expect(t.estimate).toBe(3)
  await page.reload()
  await page.keyboard.press('Alt+3').catch(() => {})
  await expect(page.getByText('Entregar relatório E2E').first()).toBeVisible()
})

test('cria um evento com horário', async ({ page }) => {
  await criar(page, 'Reunião E2E amanhã 14h', 'Evento')
  await expect.poll(async () => (await salvo(page)).events?.find((e: { title: string }) => e.title === 'Reunião E2E')?.start).toBe('14:00')
})

test('cria uma nota', async ({ page }) => {
  await criar(page, 'Nota E2E', 'Nota')
  await expect.poll(async () => (await salvo(page)).notes?.some((n: { title: string }) => n.title === 'Nota E2E')).toBe(true)
})

test('dados também ficam no IndexedDB e voltam se o localStorage sumir', async ({ page }) => {
  await criar(page, 'Tarefa guardada no IndexedDB')
  await expect.poll(async () => (await salvo(page)).tasks?.length).toBe(1)
  await page.evaluate(() => { localStorage.removeItem('kairotec:data'); localStorage.setItem('kairotec:data-idb', '1') })
  await page.reload()
  await expect.poll(async () => (await salvo(page)).tasks?.map((t: { title: string }) => t.title)).toEqual(['Tarefa guardada no IndexedDB'])
})

test('rotina agendada roda sozinha e o resultado abre na tela Rotinas', async ({ page }) => {
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('kairotec:data')!)
    const agora = new Date(Date.now() - 60000), hora = `${String(agora.getHours()).padStart(2, '0')}:${String(agora.getMinutes()).padStart(2, '0')}`
    d.settings.rotinas = { faxina: { on: true, dia: -1, hora } }
    localStorage.setItem('kairotec:data', JSON.stringify(d))
  })
  await page.reload()
  await page.getByRole('button', { name: 'Ver' }).click({ timeout: 15000 })
  await expect(page.getByText('Base limpinha')).toBeVisible()
  expect((await salvo(page)).settings.rotinas.faxina.ultimo).toBeTruthy()
})
