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

test('conversa: dúvida de uso e mudança de prazo saem na hora, e a ação só vale depois de confirmar', async ({ page }) => {
  await abrir(page)
  const j = await conversa(page), campo = j.locator('.ai-input input.input')
  await campo.fill('onde eu recupero uma tarefa que apaguei?'); await campo.press('Enter')
  await expect(j.getByText(/Dados → Lixeira/)).toBeVisible()
  await campo.fill('a contagem da doca ficou pra dia 12'); await campo.press('Enter')
  await expect(j.getByText(/Passo/).last()).toContainText('Contar doca 1')
})

test('conversa com o cérebro grande: duas perguntas seguidas, com os dados certos no pedido', async ({ page }) => {
  const pedidos: { messages: { role: string; content: string }[] }[] = []
  await page.route('http://localhost:11434/**', r => {
    const b = r.request().postDataJSON() as typeof pedidos[number]; if (b?.messages) pedidos.push(b)
    return r.fulfill({ headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, json: { choices: [{ message: { content: `Resposta ${pedidos.length} do cérebro.` } }] } })
  })
  await page.addInitScript(() => { localStorage.setItem('kairotec:llm-mode', 'servidor'); localStorage.setItem('kairotec:llm-url', 'http://localhost:11434') })
  await abrir(page)
  const j = await conversa(page), campo = j.locator('.ai-input input.input')
  await campo.fill('por que a contagem da doca 1 demora tanto?'); await campo.press('Enter')
  await expect(j.getByText('Resposta 1 do cérebro.')).toBeVisible()
  await campo.fill('e o que eu falo para a equipe sobre a contagem?'); await campo.press('Enter')
  await expect(j.getByText('Resposta 2 do cérebro.')).toBeVisible()
  expect(pedidos[1].messages[0].content).toContain('Contar doca 1')
  expect(pedidos[1].messages.some(m => m.content.includes('Resposta 1'))).toBe(true)
})

test('truque secreto: segurar a Kai por 2 segundos descobre o do tema e guarda na coleção', async ({ page }) => {
  await abrir(page)
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('kairotec:ir', { detail: 'assistente' })))
  await page.getByRole('button', { name: /Truques da Kai/ }).click()
  const kai = page.locator('.ai-topo .kai-buddy'); await kai.scrollIntoViewIfNeeded(); const c = (await kai.boundingBox())!
  await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2); await page.mouse.down(); await page.waitForTimeout(2300); await page.mouse.up()
  await expect(page.locator('.kai-fala')).toBeVisible({ timeout: 8000 })
  await expect(page.locator('.segredos [role=listitem]')).toHaveCount(1)
  await expect(page.locator('.kai-fala')).toHaveCount(0, { timeout: 8000 }) // dá o recado e volta ao normal
})

test('apertar a Kai bem quando ela começa um gesto não a deixa travada: o truque secreto ainda sai', async ({ page }) => {
  await abrir(page)
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('kairotec:ir', { detail: 'assistente' })))
  const kai = page.locator('.ai-topo .kai-buddy'); await kai.scrollIntoViewIfNeeded(); await page.waitForTimeout(1500); const c = (await kai.boundingBox())!
  await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2); await page.waitForTimeout(1500)
  await page.evaluate(() => window.addEventListener('pointerdown', () => window.dispatchEvent(new CustomEvent('kairotec:kai', { detail: 'nod' })), { capture: true, once: true }))
  await page.mouse.down(); await page.waitForTimeout(2300); await page.mouse.up() // o aperto corta o gesto que estava começando
  await expect(page.locator('.kai-fala')).toBeVisible({ timeout: 8000 })
})
