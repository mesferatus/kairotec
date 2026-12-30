import { test, expect, type Page } from '@playwright/test'

// Conversa flutuante da Kai, arquivos, modo apresentação e página compartilhada.
const hoje = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` })()
const dados = () => ({ version: 1, updatedAt: '2026-01-01T00:00:00Z',
  projects: [{ id: 'p1', name: 'Inventário', color: '#e6a87c' }],
  tasks: [{ id: 'a', title: 'Contar doca 1', status: 'todo', priority: 'media', tags: [], createdAt: '2026-01-01', projectId: 'p1', due: hoje }],
  events: [], notes: [],
  settings: { theme: 'kai', userName: 'Teste', weekStart: 1, autoExcel: false, autoCloud: false, onboarded: true, tourKai: true, novidadesVistas: '9999', briefDia: hoje, noiteDia: hoje, kaiAvisaPrazos: false } })

let erros: string[] = []
const abrir = async (page: Page) => {
  page.on('pageerror', e => erros.push(e.message))
  await page.addInitScript(d => { if (!localStorage.getItem('kairotec:data')) localStorage.setItem('kairotec:data', JSON.stringify(d)); sessionStorage.setItem('kairotec:splash', '1') }, dados())
  await page.goto('/')
  await expect(page.getByText(/entregas/i).first()).toBeVisible()
  await page.waitForTimeout(400)
}
const conversa = async (page: Page) => {
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('kairotec:ir', { detail: 'kai-conversa' })))
  const j = page.locator('.kai-janela'); await expect(j).toBeVisible(); return j
}
test.beforeEach(() => { erros = [] })
test.afterEach(() => { expect(erros, 'erros de JavaScript na página').toEqual([]) })

test('conversa flutuante: ata vira tarefas e Esc fecha', async ({ page }) => {
  await abrir(page)
  const j = await conversa(page)
  const campo = j.locator('.ai-input input.input')
  await campo.fill('ata: - Enviar contagem da doca 2 sexta')
  await campo.press('Enter')
  await expect(j.getByText('Enviar contagem da doca 2').first()).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.kai-janela')).toHaveCount(0)
})

test('conversa: arquivo CSV anexado aparece pronto para enviar', async ({ page }) => {
  await abrir(page)
  const j = await conversa(page)
  await j.locator('input[type=file]').setInputFiles({ name: 'estoque.csv', mimeType: 'text/csv', buffer: Buffer.from('item;qtd\nparafuso;10\nporca;5\n') })
  await expect(j.locator('.ai-anexo-pronto')).toContainText('estoque.csv')
})

test('modo apresentação liga e desliga com Ctrl+Shift+H', async ({ page, isMobile }) => {
  test.skip(isMobile, 'atalho de teclado')
  await abrir(page)
  await page.keyboard.press('Control+Shift+H')
  await expect(page.locator('html')).toHaveClass(/apresentacao/)
  await page.keyboard.press('Control+Shift+H')
  await expect(page.locator('html')).not.toHaveClass(/apresentacao/)
})

test('link de página compartilhada mostra o texto só para leitura', async ({ page }) => {
  page.on('pageerror', e => erros.push(e.message))
  await page.route('https://api.github.com/gists/pag1', r => r.fulfill({ json: { files: { 'kairotec-pagina.json': { content: JSON.stringify({ titulo: 'Plano do inventário', icone: '📦', texto: '## Objetivo\nContar **tudo** até sexta.\n- [ ] Doca 1', por: 'Ana', at: new Date().toISOString() }) } } } }))
  await page.goto('/?pagina=pag1')
  await expect(page.getByRole('heading', { name: /Plano do inventário/ })).toBeVisible()
  await expect(page.getByText('só leitura')).toBeVisible()
  await expect(page.getByText('Doca 1')).toBeVisible()
})

test('truques: pelo pedido na conversa e pela seção da tela da Kai', async ({ page }) => {
  await abrir(page)
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('kairotec:ir', { detail: 'assistente' })))
  await page.getByRole('button', { name: /Truques da Kai/ }).click()
  await page.locator('.truques button', { hasText: 'Virar fantasma' }).click()
  await expect(page.locator('.ai-topo .kai-face').getByText('buu!')).toBeAttached({ timeout: 8000 })
  await expect(page.locator('.kai-face').getByText('buu!')).toHaveCount(0, { timeout: 8000 }) // toca uma vez e some
  const campo = page.locator('.ai-input input.input'); await campo.fill('Kai, vira fantasma'); await campo.press('Enter')
  await expect(page.getByText('Virar fantasma').first()).toBeVisible()
  await expect(page.locator('.ai-topo .kai-face').getByText('buu!')).toBeAttached({ timeout: 8000 })
})
