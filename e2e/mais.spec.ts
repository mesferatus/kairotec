import { test, expect, type Page, type BrowserContext } from '@playwright/test'

// Mais fluxos: busca com filtros, quadro pelo teclado, PIN com as janelas do app e sincronização entre dois aparelhos.
const T = (id: string, title: string, x: Record<string, unknown> = {}) => ({ id, title, status: 'todo', priority: 'media', tags: [], createdAt: '2026-01-01', ...x })
// "ontem" no fuso do navegador do teste (São Paulo), não no fuso da máquina
const ontem = new Date(Date.now() - 86400000 * 2).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
const dados = () => ({ version: 1, updatedAt: '2026-01-01T00:00:00Z',
  projects: [{ id: 'p1', name: 'BI Logística', color: '#e6a87c' }, { id: 'p2', name: 'Pessoal', color: '#8fb8ff' }],
  tasks: [T('a', 'Atualizar painel OTIF', { projectId: 'p1', due: ontem }), T('b', 'Revisar lead time', { projectId: 'p1' }), T('c', 'Comprar presente', { projectId: 'p2', due: ontem })],
  events: [], notes: [],
  settings: { theme: 'cafe', userName: 'Teste', weekStart: 1, autoExcel: false, autoCloud: false, onboarded: true, tourKai: true, novidadesVistas: '9999' } })

let erros: string[] = []
const abrir = async (page: Page, extra: Record<string, string> = {}) => {
  page.on('pageerror', e => erros.push(e.message))
  await page.addInitScript(([d, extra]) => {
    if (!localStorage.getItem('kairotec:data')) { localStorage.setItem('kairotec:data', JSON.stringify(d)); for (const [k, v] of Object.entries(extra)) localStorage.setItem(k, v) }
    sessionStorage.setItem('kairotec:splash', '1')
  }, [dados(), extra] as const)
  await page.goto('/')
  await expect(page.getByText(/entregas/i).first()).toBeVisible()
  await page.waitForTimeout(500)
}
const ir = (page: Page, v: string) => page.evaluate(v => window.dispatchEvent(new CustomEvent('kairotec:ir', { detail: v })), v)
const salvo = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('kairotec:data') ?? '{}'))
test.beforeEach(({ isMobile }) => { erros = []; test.skip(isMobile, 'fluxos de teclado e PC') })
test.afterEach(() => { expect(erros, 'erros de JavaScript na página').toEqual([]) })

test('busca com filtros acha só as tarefas atrasadas do projeto', async ({ page }) => {
  await abrir(page)
  await page.keyboard.press('Control+k')
  const campo = page.getByRole('textbox', { name: 'Buscar ou executar' })
  await campo.pressSequentially('@bi prazo:atrasada')
  const dlg = page.getByRole('dialog', { name: 'Buscar ou executar' })
  await expect(dlg.getByText('Atualizar painel OTIF')).toBeVisible()
  await expect(dlg.getByText('Comprar presente')).toHaveCount(0)
  await expect(dlg.getByText('Revisar lead time')).toHaveCount(0)
})

test('quadro: seta para a direita muda a coluna', async ({ page }) => {
  await abrir(page)
  await ir(page, 'entregas')
  const card = page.locator('.tcard[data-task="b"]')
  await card.focus()
  await page.keyboard.press('ArrowRight')
  await expect.poll(async () => (await salvo(page)).tasks.find((t: { id: string }) => t.id === 'b').status).toBe('doing')
  const b = (await salvo(page)).tasks.find((t: { id: string }) => t.id === 'b')
  expect(b.editadoEm).toBeTruthy()
})

test('PIN é digitado na janela do app (campo de senha)', async ({ page }) => {
  await abrir(page)
  await ir(page, 'ajustes')
  await page.locator('.sec-h', { hasText: 'Você' }).click()
  await page.getByRole('button', { name: 'Definir PIN' }).click()
  const campo = page.locator('.dlg input')
  await expect(campo).toHaveAttribute('type', 'password')
  await campo.fill('2468'); await page.keyboard.press('Enter')
  await page.locator('.dlg input').fill('2468'); await page.keyboard.press('Enter')
  await expect.poll(async () => !!(await salvo(page)).settings.pinHash).toBe(true)
})

test('dois aparelhos editando ao mesmo tempo: a nuvem fica com as duas edições', async ({ browser }) => {
  // um Gist de mentira, compartilhado pelos dois aparelhos
  let gist = JSON.stringify(dados())
  const nuvem = async (ctx: BrowserContext) => ctx.route('https://api.github.com/**', async route => {
    const r = route.request()
    if (r.method() === 'PATCH') { gist = JSON.parse(r.postData()!).files['kairotec-dados.json'].content; return route.fulfill({ json: {} }) }
    return route.fulfill({ json: { id: 'G1', files: { 'kairotec-dados.json': { content: gist, truncated: false } } } })
  })
  const sync = { 'kairotec:sync-token': 'ghp_teste', 'kairotec:sync-gist': 'G1', 'kairotec:sync-base': '2026-01-01T00:00:00Z' }
  const ca = await browser.newContext(), cb = await browser.newContext()
  await nuvem(ca); await nuvem(cb)
  const pa = await ca.newPage(), pb = await cb.newPage()
  await abrir(pa, sync); await abrir(pb, sync)
  await ir(pa, 'entregas'); await ir(pb, 'entregas')
  // as duas edições antes de qualquer envio (cada aparelho só envia 1,2 s depois)
  for (const [p, id] of [[pa, 'a'], [pb, 'b']] as const) {
    await p.locator(`.tcard[data-task="${id}"]`).focus()
    await p.keyboard.press('ArrowRight')
  }
  const status = (d: { tasks: { id: string; status: string }[] }) => Object.fromEntries(d.tasks.map(t => [t.id, t.status]))
  await pa.waitForTimeout(4000)
  expect(status(JSON.parse(gist))).toMatchObject({ a: 'doing', b: 'doing' })
  await pa.evaluate(() => window.dispatchEvent(new Event('kairotec:pull')))
  await expect.poll(async () => status(await salvo(pa))).toMatchObject({ a: 'doing', b: 'doing' })
  await ca.close(); await cb.close()
})

test('anexa um arquivo numa tarefa e ele continua lá depois de recarregar', async ({ page }) => {
  await abrir(page)
  await ir(page, 'entregas')
  await page.locator('.tcard[data-task="b"]').click()
  await page.locator('.anexos input[type=file]').setInputFiles({ name: 'pauta.txt', mimeType: 'text/plain', buffer: Buffer.from('pauta da reunião') })
  await expect(page.locator('.anexo-n', { hasText: 'pauta.txt' })).toBeVisible()
  await page.getByRole('button', { name: 'Salvar' }).click()
  await expect.poll(async () => (await salvo(page)).tasks.find((t: { id: string }) => t.id === 'b').anexos?.[0]?.nome).toBe('pauta.txt')
  await page.reload()
  await expect(page.getByText(/entregas/i).first()).toBeVisible()
  await ir(page, 'entregas')
  await page.locator('.tcard[data-task="b"]').click()
  await expect(page.locator('.anexo-n', { hasText: 'pauta.txt' })).not.toContainText('outro aparelho')
})

test('link de projeto compartilhado mostra o andamento só para leitura', async ({ page }) => {
  page.on('pageerror', e => erros.push(e.message))
  const proj = { nome: 'BI Logística', cor: '#e6a87c', at: new Date().toISOString(), pct: 50, por: 'Callisto',
    entregas: [{ titulo: 'Painel OTIF', status: 'Concluída', prazo: '2026-12-10', feita: true }, { titulo: 'Lead time', status: 'Fazendo', prazo: '2099-01-01', feita: false }],
    marcos: [{ titulo: 'Piloto', data: '2026-12-20', feito: false }] }
  await page.route('https://api.github.com/gists/P1', r => r.fulfill({ json: { files: { 'kairotec-projeto.json': { content: JSON.stringify(proj) } } } }))
  await page.goto('/?projeto=P1')
  await expect(page.getByRole('heading', { name: 'BI Logística' })).toBeVisible()
  await expect(page.getByText('Lead time')).toBeVisible()
  await expect(page.getByText('50% concluído')).toBeVisible()
  await expect(page.locator('input, textarea')).toHaveCount(0)
})
