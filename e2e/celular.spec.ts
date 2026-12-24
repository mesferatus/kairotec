import { test, expect, type Page } from '@playwright/test'

// Celular: a tela não balança, não vaza, não sobra espaço no fim e o arrastar em Entregas passa as colunas.
const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
const dados = { version: 1, updatedAt: '2026-01-01T00:00:00Z', projects: [{ id: 'p1', name: 'BI Logística', color: '#e6a87c' }], events: [],
  tasks: Array.from({ length: 15 }, (_, i) => ({ id: 't' + i, title: `Tarefa número ${i} com título longo`, status: ['backlog', 'todo', 'doing', 'review', 'done'][i % 5], priority: 'media', tags: [], createdAt: '2026-01-01', due: hoje, projectId: 'p1' })),
  notes: [{ id: 'n1', title: 'Relatório da Kai', icon: '💛', locked: true, folder: 'Geral', tags: [], updatedAt: '2026-01-01T00:00:00Z', body: '_Eu escrevo aqui um pouquinho sobre cada dia seu. Esta página se atualiza sozinha._\n\n### terça-feira, 15\nRiscamos “Validar base de fornecedores” da lista, e foi um dia bem comprido!' }],
  settings: { theme: 'cafe', userName: 'Teste', weekStart: 1, autoExcel: false, autoCloud: false, onboarded: true, tourKai: true, novidadesVistas: '9999', noiteDia: hoje, briefDia: hoje, diarioKai: false } }
const conversa = Array.from({ length: 16 }, (_, i) => i % 2 ? { role: 'assistant', content: 'Hoje você tem:\n- Reunião\n- Relatório' }
  : { role: 'user', content: 'O que significa', anexo: { nome: '2026_Termos_Autorizacao_Fulano_e_Beltrana_ASSINAR_VERSAO_FINAL.pdf', texto: '' } })
const abrir = async (page: Page, tela: string) => {
  await page.addInitScript(([d, c]) => { localStorage.setItem('kairotec:data', JSON.stringify(d)); localStorage.setItem('kairotec:kai-conversa', JSON.stringify(c)); sessionStorage.setItem('kairotec:splash', '1') }, [dados, conversa] as const)
  await page.goto('/'); await expect(page.locator('.main h1').first()).toBeAttached()
  await ir(page, tela)
}
const ir = async (page: Page, tela: string) => { await page.evaluate(v => window.dispatchEvent(new CustomEvent('kairotec:ir', { detail: v })), tela); await page.waitForTimeout(700) }
/** Partes mais largas que a tela que não estão dentro de uma área feita para rolar de lado. */
const vazando = (page: Page) => page.evaluate(() => Array.from(document.querySelectorAll('.main *')).filter(e => {
  const r = e.getBoundingClientRect(); if (!r.width || (r.right <= innerWidth + 1 && r.left >= -1)) return false
  for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) if (/auto|scroll/.test(getComputedStyle(a).overflowX) && !a.matches('.ai-msgs')) return false
  return !e.closest('svg')
}).map(e => `${e.tagName}.${e.getAttribute('class')}`).slice(0, 4))

test.beforeEach(({ isMobile }) => { test.skip(!isMobile, 'só no celular') })

test('arrastar para o lado em Entregas passa as colunas e não troca de aba', async ({ page }) => {
  await abrir(page, 'entregas')
  const cdp = await page.context().newCDPSession(page)
  const arrasta = async (seletor: string) => {
    const b = (await page.locator(seletor).first().boundingBox())!, y = b.y + b.height / 2
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 330, y }] })
    for (let x = 310; x >= 70; x -= 20) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] }); await page.waitForTimeout(12) }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await page.waitForTimeout(900)
  }
  await expect(page.locator('.col-abas .chip.on')).toContainText('A fazer')
  await arrasta('.col[data-status="todo"] .tcard') // com o dedo em cima de uma entrega
  await expect(page.locator('.main h1')).toHaveText('Entregas')
  await expect(page.locator('.col-abas .chip.on')).toContainText('Em andamento')
  await arrasta('.col[data-status="doing"] .col-h') // e no título da coluna
  await expect(page.locator('.main h1')).toHaveText('Entregas')
  await expect(page.locator('.col-abas .chip.on')).not.toContainText('Em andamento')
  const due = await page.evaluate(() => (JSON.parse(localStorage.getItem('kairotec:data') || '{}').tasks ?? []).map((t: { due: string }) => t.due))
  expect(due.every((d: string) => d === hoje)).toBe(true) // nenhuma foi adiada sem querer
})

test('nada vaza nem sobra espaço no fim das telas', async ({ page }) => {
  await abrir(page, 'inicio')
  for (const v of ['inicio', 'calendario', 'entregas', 'assistente', 'ideias', 'bemestar', 'insights', 'rotinas', 'widgets', 'diario', 'ajustes']) {
    await ir(page, v)
    expect(await vazando(page), `tela ${v}`).toEqual([])
    const sobra = await page.evaluate(() => { window.scrollTo({ top: 1e6, behavior: 'instant' }); if (scrollY < 5) return 0
      const fim = Math.max(...Array.from(document.querySelectorAll('.main .card, .main .col, .main button, .main input')).map(e => e.getBoundingClientRect().bottom)); return document.querySelector('.side')!.getBoundingClientRect().top - fim })
    expect(sobra, `espaço no fim de ${v}`).toBeLessThan(60)
  }
})

test('página trancada do caderno cabe na tela', async ({ page }) => {
  await abrir(page, 'notas')
  if (!await page.locator('.lock-bar').isVisible()) await page.locator('.titem', { hasText: 'Relatório da Kai' }).first().click()
  await expect(page.locator('.bn-editor')).toContainText('Validar base')
  expect(await vazando(page)).toEqual([])
  await expect(page.locator('.bn-editor')).not.toContainText('_Eu')
})

test('conversa da Kai: caixa à vista, bolha dentro da tela e Kai parada quando nada acontece', async ({ page }) => {
  await abrir(page, 'assistente')
  await expect(page.locator('.ai-input .input')).toBeInViewport()
  expect(await vazando(page)).toEqual([])
  const antes = await page.evaluate(() => scrollY)
  await page.locator('.ai-input .input').fill('Como estou indo?'); await page.keyboard.press('Enter')
  await expect(page.locator('.ai-msg').last()).toContainText('Seus números')
  expect(await page.evaluate(() => scrollY)).toBe(antes)
  // as carinhas das respostas não gastam processador
  const mexeu = await page.evaluate(() => new Promise<number>(ok => { let n = 0; const o = new MutationObserver(l => { n += l.length }); document.querySelectorAll('.ai-av').forEach(e => o.observe(e, { subtree: true, attributes: true, childList: true })); setTimeout(() => { o.disconnect(); ok(n) }, 3000) }))
  expect(mexeu).toBe(0)
})
