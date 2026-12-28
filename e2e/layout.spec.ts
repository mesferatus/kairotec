import { test, expect, type Page } from '@playwright/test'

// Layout: abre todas as telas (PC e celular) e confere que nada vaza para os lados
// e que, no PC, as telas fixas não rolam a página inteira.
const T = (id: string, title: string, x: Record<string, unknown> = {}) => ({ id, title, status: 'todo', priority: 'media', tags: [], createdAt: '2026-01-01', ...x })
const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
const dados = { version: 1, updatedAt: '2026-01-01T00:00:00Z',
  projects: [{ id: 'p1', name: 'BI Logística com um nome bem comprido para testar', color: '#e6a87c' }],
  tasks: Array.from({ length: 14 }, (_, i) => T('t' + i, `Tarefa número ${i} com título longo para ver se quebra a linha certinho`, { projectId: 'p1', due: hoje, status: ['todo', 'doing', 'review', 'done'][i % 4] })),
  events: [{ id: 'e1', title: 'Reunião de alinhamento semanal com fornecedores', date: hoje, start: '09:00', end: '10:00' }],
  notes: [{ id: 'n1', title: 'Página de teste', icon: '📄', body: 'Texto', folder: 'Geral', tags: [], updatedAt: '2026-01-01T00:00:00Z' }],
  settings: { theme: 'cafe', userName: 'Teste', weekStart: 1, autoExcel: false, autoCloud: false, onboarded: true, tourKai: true, novidadesVistas: '9999', noiteDia: hoje } }
const TELAS = ['inicio', 'calendario', 'entregas', 'notas', 'assistente', 'ideias', 'bemestar', 'insights', 'rotinas', 'widgets', 'diario', 'ajustes']
const FIXAS = TELAS

test('nenhuma tela vaza para os lados', async ({ page, isMobile }) => {
  const erros: string[] = []; page.on('pageerror', e => erros.push(e.message))
  await page.addInitScript(d => { localStorage.setItem('kairotec:data', JSON.stringify(d)); sessionStorage.setItem('kairotec:splash', '1') }, dados)
  await page.goto('/'); await page.waitForTimeout(800)
  for (const v of TELAS) {
    await page.evaluate(v => window.dispatchEvent(new CustomEvent('kairotec:ir', { detail: v })), v)
    await page.waitForTimeout(700)
    const m = await page.evaluate(() => ({ larg: document.documentElement.scrollWidth, tela: innerWidth, alt: document.documentElement.scrollHeight, altTela: innerHeight }))
    expect(m.larg, `tela ${v}: conteúdo mais largo que a tela`).toBeLessThanOrEqual(m.tela + 1)
    if (!isMobile && FIXAS.includes(v)) expect(m.alt, `tela ${v}: no PC a página não deveria rolar`).toBeLessThanOrEqual(m.altTela + 2)
  }
  expect(erros).toEqual([])
})

test('no PC o quadro de Entregas fica fixo e só as colunas rolam', async ({ page, isMobile }) => {
  test.skip(isMobile, 'no celular as colunas passam de lado')
  await page.addInitScript(d => { localStorage.setItem('kairotec:data', JSON.stringify(d)); sessionStorage.setItem('kairotec:splash', '1') },
    { ...dados, tasks: Array.from({ length: 20 }, (_, i) => T('q' + i, `Entrega número ${i} com título longo para ocupar várias linhas`, { projectId: 'p1', status: 'done' })) })
  await page.goto('/'); await page.waitForTimeout(800)
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('kairotec:ir', { detail: 'entregas' })))
  await expect(page.locator('.board')).toBeVisible()
  for (const [desk, width, height] of [[false, 1366, 800], [true, 1279, 700], [true, 1000, 620], [true, 1920, 1000]] as const) {
    await page.setViewportSize({ width, height })
    await page.evaluate(d => document.documentElement.classList.toggle('desk', d), desk)
    await page.waitForTimeout(500)
    const m = await page.evaluate(() => {
      const mexe = (s: string) => { const e = document.querySelector(s)!; e.scrollTo({ top: 300, left: 300, behavior: 'instant' }); return [e.scrollTop, e.scrollLeft] }
      return { main: mexe('.main'), pagina: mexe('.page'), coluna: mexe('.col[data-status="done"] .scroll'), fim: document.querySelector('.board')!.getBoundingClientRect().bottom, tela: innerHeight }
    })
    expect(m.main, `${width}x${height}: a tela não rola`).toEqual([0, 0])
    expect(m.pagina, `${width}x${height}: a página não rola`).toEqual([0, 0])
    expect(m.coluna[0], `${width}x${height}: a coluna rola por dentro`).toBeGreaterThan(0)
    expect(m.fim, `${width}x${height}: o quadro cabe na tela`).toBeLessThanOrEqual(m.tela)
  }
  await page.setViewportSize({ width: 1279, height: 739 })
  await page.waitForTimeout(400)
  if (process.env.PRINT) await page.screenshot({ path: process.env.PRINT })
})

const abrir = async (page: Page, v: string) => {
  await page.addInitScript(d => { localStorage.setItem('kairotec:data', JSON.stringify(d)); sessionStorage.setItem('kairotec:splash', '1') }, dados)
  await page.goto('/'); await page.waitForTimeout(800)
  await page.evaluate(v => { document.documentElement.classList.add('desk'); window.dispatchEvent(new CustomEvent('kairotec:ir', { detail: v })) }, v)
  await page.waitForTimeout(700)
}

// tamanho real de um notebook com o Windows em 150%, e a menor janela do app
for (const [width, height] of [[1280, 752], [900, 600]]) {
  test(`no PC (${width}x${height}) nenhuma tela rola inteira nem joga cartão para fora`, async ({ page, isMobile }) => {
    test.skip(isMobile, 'só no PC')
    await page.setViewportSize({ width, height })
    await abrir(page, 'inicio')
    for (const v of TELAS) {
      await page.evaluate(v => window.dispatchEvent(new CustomEvent('kairotec:ir', { detail: v })), v)
      await page.waitForTimeout(600)
      // espera a animação de entrada (a tela desliza 10 px) terminar antes de medir
      await expect.poll(() => page.evaluate(() => { const main = document.querySelector('.main')!; return main.scrollHeight - main.clientHeight }), { message: `tela ${v}: a página não rola` }).toBeLessThanOrEqual(1)
      const fora = await page.evaluate(() => Math.max(0, ...Array.from(document.querySelectorAll('.main .card'), c => c.getBoundingClientRect().right)) - innerWidth)
      expect(fora, `tela ${v}: cartão para fora à direita`).toBeLessThanOrEqual(0)
    }
  })

  test(`no PC (${width}x${height}) a janela do evento cabe inteira, com título e Salvar à vista`, async ({ page, isMobile }) => {
    test.skip(isMobile, 'só no PC')
    await page.setViewportSize({ width, height })
    await abrir(page, 'calendario')
    await page.locator('.main').getByRole('button', { name: 'Lista', exact: true }).click()
    await page.locator('.cl-it').first().click()
    const janela = page.locator('.modal')
    await expect(janela).toBeVisible(); await page.waitForTimeout(600)
    await janela.locator('.modal-b').evaluate(e => e.scrollTo({ top: 9999, behavior: 'instant' }))
    for (const alvo of [janela, janela.locator('.modal-h'), janela.getByRole('button', { name: 'Salvar' })]) await expect(alvo).toBeInViewport({ ratio: 1 })
  })
}

test('no PC a Linha de Entregas rola por dentro, sem empurrar o menu', async ({ page, isMobile }) => {
  test.skip(isMobile, 'só no PC')
  await page.setViewportSize({ width: 1280, height: 752 })
  await abrir(page, 'entregas')
  await page.locator('.main').getByRole('button', { name: 'Linha', exact: true }).click()
  await expect(page.locator('.gt')).toBeVisible()
  const m = await page.evaluate(() => {
    const app = document.querySelector('.app')!, dentro = document.querySelector('.gantt .scroll')!
    app.scrollLeft = 300; dentro.scrollTo({ left: 300, behavior: 'instant' })
    return { app: app.scrollLeft, dentro: dentro.scrollLeft, menu: document.querySelector('.side')!.getBoundingClientRect().left, cartao: document.querySelector('.gantt')!.getBoundingClientRect().right }
  })
  expect(m.app).toBe(0); expect(m.menu).toBeGreaterThanOrEqual(0)
  expect(m.dentro).toBeGreaterThan(0); expect(m.cartao).toBeLessThanOrEqual(1280)
})

test('no PC o menu não cobre o conteúdo e o aviso não cobre a janela aberta', async ({ page, isMobile }) => {
  test.skip(isMobile, 'só no PC')
  await page.setViewportSize({ width: 1280, height: 752 })
  await abrir(page, 'entregas')
  const menu = await page.evaluate(() => ({ menu: document.querySelector('.side')!.getBoundingClientRect().right, conteudo: document.querySelector('.main')!.getBoundingClientRect().left }))
  expect(menu.menu).toBeLessThanOrEqual(menu.conteudo)
  // cria um aviso (adiar uma tarefa) e abre outra tarefa logo em seguida
  await page.locator('.tcard').first().click({ button: 'right' })
  await page.getByText('Adiar 1 dia').click()
  await expect(page.locator('.toast').first()).toBeVisible()
  await page.locator('.tcard .t').first().click()
  await expect(page.locator('.modal')).toBeVisible()
  await expect.poll(() => page.evaluate(() => {
    const m = document.querySelector('.modal')!.getBoundingClientRect(), t = Array.from(document.querySelectorAll('.toast'), e => e.getBoundingClientRect())
    return t.length > 0 && t.every(r => r.right <= m.left || r.left >= m.right || r.bottom <= m.top || r.top >= m.bottom)
  })).toBe(true)
})
