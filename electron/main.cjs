// Kairotec · app de desktop (Windows)
// - Carrega o app empacotado por um protocolo próprio (app://kairotec)
// - Lembra tamanho/posição da janela, ícone na bandeja, inicia com o Windows
// - Atalho global Ctrl+Alt+K para criar algo de qualquer lugar
// - Lê a agenda do Outlook instalado (sem senha, pelo próprio Windows)
// - Busca APIs sem o bloqueio de navegador (links .ics, Microsoft) — só HTTPS
// - Atualiza sozinho pelos Releases do GitHub
const { app, BrowserWindow, protocol, net, shell, ipcMain, Menu, Tray, globalShortcut, nativeImage, screen, safeStorage, dialog, desktopCapturer, Notification } = require('electron')
const path = require('node:path')
const fs = require('node:fs')
const { pathToFileURL } = require('node:url')
const { execFile } = require('node:child_process')
const cerebro = require('./cerebro.cjs')

// No Windows o app abre sem terminal: escrever no console dá "EPIPE: broken pipe" e uma janela de erro.
// Ignora falhas de escrita no console e nunca mostra erro por isso.
for (const s of [process.stdout, process.stderr]) s?.on?.('error', () => {})
for (const k of ['log', 'info', 'warn', 'error', 'debug']) { const f = console[k].bind(console); console[k] = (...a) => { try { f(...a) } catch { /* sem console */ } } }
// Teste automático do .exe no CI: `Kairotec.exe --teste-fumaca=C:\saida.txt` abre o app numa pasta de dados
// vazia, confere se a tela carregou (sem a tela de erro) e fecha com código 0 (ok) ou 1 (falhou).
const FUMACA = (process.argv.find(a => a.startsWith('--teste-fumaca=')) || '').slice('--teste-fumaca='.length)
if (FUMACA) {
  app.setPath('userData', path.join(require('node:os').tmpdir(), 'kairotec-teste-' + process.pid))
  const fim = (ok, msg) => { try { fs.writeFileSync(FUMACA, (ok ? 'OK ' : 'FALHOU ') + msg) } catch { /* ignore */ } app.exit(ok ? 0 : 1) }
  process.on('uncaughtException', e => fim(false, String(e?.stack || e)))
  setTimeout(() => fim(false, 'o teste passou de 4 min'), 240000)
  module.exports.fumaca = fim
}
process.on('uncaughtException', e => { if (FUMACA) return; if (e && (e.code === 'EPIPE' || /EPIPE|broken pipe/i.test(String(e.message)))) return; try { require('electron').dialog.showErrorBox('Kairotec', String(e?.stack || e)) } catch { /* ignore */ } })

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }])
const DIST = path.join(__dirname, '..', 'dist')
const ICON = path.join(__dirname, 'icon.png')
let win, tray, quitting = false

// ---------- preferências do app de desktop ----------
const PREFS = () => path.join(app.getPath('userData'), 'desktop.json')
const readPrefs = () => { try { return JSON.parse(fs.readFileSync(PREFS(), 'utf8')) } catch { return {} } }
const writePrefs = p => { try { fs.writeFileSync(PREFS(), JSON.stringify({ ...readPrefs(), ...p })) } catch { /* ignore */ } }

function boundsOk(b) {
  if (!b) return false
  return screen.getAllDisplays().some(d => b.x >= d.workArea.x - 50 && b.y >= d.workArea.y - 50 && b.x < d.workArea.x + d.workArea.width && b.y < d.workArea.y + d.workArea.height)
}

const soloId = url => { try { return new URL(url).searchParams.get('solo') } catch { return null } }
function soloBounds(url) {
  const b = (readPrefs().solo ?? {})[soloId(url)]
  return boundsOk(b) ? b : { width: 960, height: 820 }
}

/** Ctrl+Alt+T: janelinha rápida de tarefa por cima de qualquer programa (o app não precisa aparecer) */
let rapida = null
function abrirRapida() {
  if (rapida && !rapida.isDestroyed()) { rapida.show(); rapida.focus(); return }
  const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea, W = 560, H = 132
  rapida = new BrowserWindow({ x: Math.round(d.x + (d.width - W) / 2), y: Math.round(d.y + d.height * .22), width: W, height: H, frame: false, resizable: false, alwaysOnTop: true,
    skipTaskbar: true, show: false, transparent: true, backgroundColor: '#00000000', icon: ICON, title: 'Kairotec · tarefa rápida',
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true } })
  rapida.loadURL('app://kairotec/?rapida=1')
  rapida.once('ready-to-show', () => { rapida.show(); rapida.focus() })
  rapida.on('blur', () => { if (rapida && !rapida.isDestroyed()) rapida.close() })
  rapida.on('closed', () => { rapida = null })
}
ipcMain.on('kairotec:rapida-criar', (_e, texto) => { if (win && typeof texto === 'string' && texto.trim()) win.webContents.send('kairotec:criar-texto', texto.trim().slice(0, 300)); if (rapida && !rapida.isDestroyed()) rapida.close() })
ipcMain.on('kairotec:rapida-fechar', () => { if (rapida && !rapida.isDestroyed()) rapida.close() })
// janela de página: sempre por cima das outras
ipcMain.handle('kairotec:sempre-no-topo', (e, on) => { const w = BrowserWindow.fromWebContents(e.sender); if (!w) return false; w.setAlwaysOnTop(!!on, 'floating'); return w.isAlwaysOnTop() })
// teclas de mídia controlam o cronômetro de foco (só enquanto você pediu, para não roubar a música dos outros apps)
ipcMain.on('kairotec:teclas-midia', (_e, on) => {
  for (const k of ['MediaPlayPause', 'MediaStop']) if (globalShortcut.isRegistered(k)) globalShortcut.unregister(k)
  if (on) { globalShortcut.register('MediaPlayPause', () => win?.webContents.send('kairotec:midia', 'play')); globalShortcut.register('MediaStop', () => win?.webContents.send('kairotec:midia', 'stop')) }
})

function createWindow() {
  const p = readPrefs(), b = boundsOk(p.bounds) ? p.bounds : { width: 1440, height: 900 }
  win = new BrowserWindow({
    ...b, minWidth: 900, minHeight: 600,
    backgroundColor: p.bg || '#0b0806', title: 'Kairotec', show: false, icon: ICON,
    titleBarStyle: 'hidden', titleBarOverlay: { color: p.bg || '#0b0806', symbolColor: p.fg || '#fffbff', height: 36 },
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true },
  })
  if (p.maximized) win.maximize()
  win.once('ready-to-show', () => { if (!process.argv.includes('--oculto')) win.show() })
  win.webContents.setWindowOpenHandler(({ url }) => {
    // página do caderno numa janela só dela (os dados andam entre as janelas pelo BroadcastChannel)
    if (url.startsWith('app://kairotec/') && url.includes('?solo=')) return { action: 'allow', overrideBrowserWindowOptions: {
      ...soloBounds(url), minWidth: 420, minHeight: 360, autoHideMenuBar: true, icon: ICON, title: 'Kairotec · página',
      backgroundColor: readPrefs().bg || '#0b0806', webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true } } }
    if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }
  })
  win.webContents.on('did-create-window', (filha, det) => {
    // cada página separada lembra o tamanho e a posição dela
    const id = soloId(det?.url ?? '')
    if (id) { const g = () => { if (!filha.isMinimized() && !filha.isMaximized()) { const all = readPrefs().solo ?? {}; all[id] = filha.getBounds(); writePrefs({ solo: all }) } }; filha.on('resize', g); filha.on('move', g) }
    filha.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' } })
    filha.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://')) { e.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url) } })
  })
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://')) { e.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url) } })
  const save = () => { if (!win.isMaximized() && !win.isMinimized()) writePrefs({ bounds: win.getBounds() }); writePrefs({ maximized: win.isMaximized() }) }
  win.on('resize', save); win.on('move', save)
  win.on('close', e => { if (!quitting && readPrefs().tray !== false) { e.preventDefault(); win.hide() } })
  win.loadURL('app://kairotec/')
}
const show = () => { if (!win) return; if (win.isMinimized()) win.restore(); win.show(); win.focus() }

if (!app.requestSingleInstanceLock()) app.quit()
else app.on('second-instance', (_e, argv) => { if (!acaoNotif(argv)) show() })

// ---------- notificação do Windows com botões (Concluir / Adiar 1 h) ----------
// os botões abrem kairotec://notif?... → o Windows chama o app de novo → second-instance → janela recebe a ação
app.setAsDefaultProtocolClient('kairotec')
function acaoNotif(argv = []) {
  const u = argv.find(a => typeof a === 'string' && a.startsWith('kairotec://')); if (!u) return false
  try {
    const q = new URL(u), dados = Object.fromEntries(q.searchParams), acao = dados.acao || 'abrir'
    if (acao === 'abrir') show()
    win?.webContents.send('kairotec:notif', { action: acao, data: dados })
  } catch { /* link estranho: ignora */ }
  return true
}
const xml = t => String(t).replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c])
const notifs = new Set()
ipcMain.on('kairotec:notificar', (_e, { titulo, texto, dados } = {}) => {
  if (!Notification.isSupported()) return
  const qs = new URLSearchParams(dados || {}).toString(), link = acao => xml(`kairotec://notif?acao=${acao}${qs ? '&' + qs : ''}`)
  const botoes = dados && Object.keys(dados).length > 0
  const n = process.platform === 'win32' && botoes
    ? new Notification({ toastXml: `<toast activationType="protocol" launch="${link('abrir')}"><visual><binding template="ToastGeneric"><text>${xml(titulo)}</text><text>${xml(texto)}</text></binding></visual>` +
        `<actions><action content="✅ Concluir" activationType="protocol" arguments="${link('feito')}"/><action content="${dados.task ? '⏰ Para amanhã' : '⏰ Adiar 1 h'}" activationType="protocol" arguments="${link('adiar')}"/></actions></toast>` })
    : new Notification({ title: String(titulo), body: String(texto) })
  n.on('click', () => { show(); win?.webContents.send('kairotec:notif', { action: 'abrir', data: dados || {} }) })
  n.on('close', () => notifs.delete(n)); notifs.add(n); setTimeout(() => notifs.delete(n), 10 * 60000)
  n.show()
})

app.setAppUserModelId('com.kairotec.app')
app.whenReady().then(() => {
  Menu.setApplicationMenu(null)
  protocol.handle('app', req => {
    const p = decodeURIComponent(new URL(req.url).pathname)
    const file = path.join(DIST, p === '/' || !path.extname(p) ? 'index.html' : p)
    if (file !== DIST && !file.startsWith(DIST + path.sep)) return new Response('Not found', { status: 404 })
    return net.fetch(pathToFileURL(file).toString())
  })
  createWindow()
  if (FUMACA) {
    const erros = []
    win.webContents.on('console-message', ev => { if (ev.level === 'error') erros.push(ev.message) })
    win.webContents.on('render-process-gone', (_e, d) => module.exports.fumaca(false, 'a tela travou: ' + d.reason))
    win.webContents.once('did-finish-load', () => setTimeout(async () => {
      try {
        const r = await win.webContents.executeJavaScript(`({ filhos: document.getElementById('root')?.children.length ?? 0, erro: /Tentar de novo/.test(document.body.innerText), texto: document.body.innerText.slice(0, 200) })`)
        let cer
        try { cer = await cerebro.teste() } catch (e) { cer = { falhou: String(e?.message || e) } }
        // o recibo do dia abre na área de trabalho?
        let recibo
        try {
          mostrarWidget(true); const w = widget
          for (let i = 0; i < 40 && !recibo; i++) { await new Promise(ok => setTimeout(ok, 250)); recibo = await w.webContents.executeJavaScript(`!!document.querySelector('.wg .rc-printer')`) && w.isVisible() }
          esconderWidget()
        } catch (e) { recibo = false; erros.push('recibo: ' + String(e?.message || e)) }
        const ok = r.filhos > 0 && !r.erro && !cer.falhou && recibo
        module.exports.fumaca(ok, JSON.stringify({ ...r, recibo, erros: erros.slice(0, 5), cerebro: cer }))
      } catch (e) { module.exports.fumaca(false, String(e)) }
    }, 6000))
    return
  }
  setupTray()
  globalShortcut.register('Control+Alt+K', () => { show(); win.webContents.send('kairotec:quick') })
  globalShortcut.register('Control+Alt+J', () => { show(); win.webContents.send('kairotec:go', 'kai-conversa') }) // conversa flutuante da Kai por cima de qualquer tela
  globalShortcut.register('Control+Alt+M', toggleMini)
  globalShortcut.register('Control+Alt+S', capturarTela) // print da tela inteira vira uma nota
  globalShortcut.register('Control+Alt+T', abrirRapida)
  setupUpdates()
  setTimeout(checarManha, 4000); setInterval(checarManha, 5 * 60 * 1000)
  setTimeout(sincWidgets, 2500)
})
app.on('before-quit', () => { quitting = true })
app.on('will-quit', () => globalShortcut.unregisterAll())
app.on('window-all-closed', () => app.quit())

// ---------- mini janela flutuante (sempre por cima, canto da tela) ----------
let mini = null
function toggleMini() {
  if (!win) return
  if (mini) { win.setAlwaysOnTop(false); win.setMinimumSize(900, 600); win.setBounds(mini); mini = null; win.webContents.send('kairotec:mini', false); show(); return }
  if (win.isMaximized()) win.unmaximize()
  mini = win.getBounds()
  const wa = screen.getDisplayMatching(mini).workArea
  win.setMinimumSize(320, 420); win.setBounds({ width: 380, height: 600, x: wa.x + wa.width - 400, y: wa.y + wa.height - 620 })
  win.setAlwaysOnTop(true, 'floating'); win.webContents.send('kairotec:mini', true); show()
}
ipcMain.on('kairotec:toggle-mini', toggleMini)

// ---------- widget do recibo: impressorinha fixa no canto direito da tela, aparece toda manhã ----------
let widget = null
const hoje = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const widgetManha = () => readPrefs().widgetManha !== false
// fica na área de trabalho: não fica por cima dos outros apps e não rouba o foco; recolhido = só a impressorinha
function widgetBounds() {
  const wa = screen.getPrimaryDisplay().workArea, w = 360, h = readPrefs().widgetRecolhido ? 150 : Math.min(wa.height - 16, 860)
  return { width: w, height: h, x: wa.x + wa.width - w - 8, y: wa.y + 8 }
}
function createWidget(imprimir) {
  widget = new BrowserWindow({
    ...widgetBounds(), frame: false, transparent: true, resizable: false, movable: false, minimizable: false, maximizable: false,
    fullscreenable: false, skipTaskbar: true, focusable: false, alwaysOnTop: false, show: false, title: 'Kairotec · recibo do dia', icon: ICON, backgroundColor: '#00000000',
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true },
  })
  widget.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' } })
  widget.webContents.on('will-navigate', e => e.preventDefault())
  widget.once('ready-to-show', () => { widget?.showInactive(); if (tray) setupTray() })
  const w = widget
  w.on('closed', () => { if (widget === w) widget = null; if (!quitting && tray) setupTray() })
  widget.loadURL(`app://kairotec/?widget=1${imprimir ? '&imprimir=1' : ''}`)
}
function mostrarWidget(imprimir = false) {
  if (widget) { widget.setBounds(widgetBounds()); widget.showInactive(); if (imprimir) widget.webContents.send('kairotec:widget-print'); return }
  createWidget(imprimir)
}
// solta a referência já: close() termina depois, e a tela Widgets precisa saber na hora que ele saiu
const esconderWidget = () => { const w = widget; widget = null; w?.close() }
// toda manhã (a partir das 6h), na primeira vez que o PC estiver ligado com o app aberto
function checarManha() {
  if (!widgetManha() || new Date().getHours() < 6) return
  const d = hoje(); if (readPrefs().widgetDia === d) return
  writePrefs({ widgetDia: d }); mostrarWidget(true)
}
ipcMain.handle('kairotec:widget', (_e, p = {}) => {
  if ('manha' in p) writePrefs({ widgetManha: !!p.manha })
  if ('recolher' in p) { writePrefs({ widgetRecolhido: !!p.recolher }); widget?.setBounds(widgetBounds()) }
  if (p.mostrar) mostrarWidget(true)
  if (p.esconder) esconderWidget()
  if (p.abrir) show()
  setupTray()
  return { manha: widgetManha(), visivel: !!widget, recolhido: !!readPrefs().widgetRecolhido }
})

// ---------- widgets da área de trabalho (tela Widgets do app): relógio, fotos, agenda, frase, contagem ----------
const wjs = new Map()
const TAM_WJ = { relogio: [420, 200], fotos: [340, 260], agenda: [320, 340], frase: [360, 150], contagem: [260, 170], notas: [300, 300], mes: [320, 320], tarefas: [320, 340], progresso: [300, 230] }
const listaWidgets = () => readPrefs().widgets ?? []
function boundsWidget(c, n) {
  const pos = (readPrefs().widgetPos ?? {})[c.id]
  if (pos && boundsOk(pos)) return pos
  const wa = screen.getPrimaryDisplay().workArea, t = TAM_WJ[c.tipo] ?? [300, 200]
  return { width: t[0], height: t[1], x: wa.x + 40 + (n % 4) * 40, y: wa.y + 40 + n * 60 }
}
function abrirWj(c, n) {
  if (wjs.has(c.id)) { wjs.get(c.id).webContents.send('kairotec:widget-cfg', c); return }
  const w = new BrowserWindow({
    ...boundsWidget(c, n), frame: false, transparent: true, resizable: true, minimizable: false, maximizable: false, fullscreenable: false,
    skipTaskbar: true, focusable: c.tipo === 'notas', alwaysOnTop: false, hasShadow: false, show: false, minWidth: 140, minHeight: 90, title: 'Kairotec · widget',
    icon: ICON, backgroundColor: '#00000000', webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true },
  })
  const salvar = () => { if (!w.isDestroyed()) writePrefs({ widgetPos: { ...(readPrefs().widgetPos ?? {}), [c.id]: w.getBounds() } }) }
  w.on('moved', salvar); w.on('resized', salvar)
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  w.webContents.on('will-navigate', e => e.preventDefault())
  w.once('ready-to-show', () => w.showInactive())
  w.on('closed', () => wjs.delete(c.id))
  w.loadURL(`app://kairotec/?widget=${encodeURIComponent(c.id)}`)
  wjs.set(c.id, w)
}
function sincWidgets() {
  const ativos = listaWidgets().filter(c => c && c.ativo && typeof c.id === 'string')
  ativos.forEach((c, i) => abrirWj(c, i))
  for (const [id, w] of wjs) if (!ativos.some(c => c.id === id)) w.close()
}
ipcMain.handle('kairotec:widgets-sync', (_e, lista) => { if (Array.isArray(lista)) { writePrefs({ widgets: lista.slice(0, 20) }); sincWidgets() } })
ipcMain.handle('kairotec:widget-cfg', (_e, id) => listaWidgets().find(c => c.id === id) ?? null)
// arrastar e mudar o tamanho pelo próprio widget (a página manda início/movimento/fim; a posição vem do cursor)
const arrastes = new Map()
ipcMain.on('kairotec:widget-arrastar', (_e, id, modo, fase) => {
  const w = wjs.get(id); if (!w || w.isDestroyed()) return
  const p = screen.getCursorScreenPoint()
  if (fase === 'inicio') { arrastes.set(id, { p, b: w.getBounds(), modo }); return }
  const a = arrastes.get(id); if (!a) return
  const dx = p.x - a.p.x, dy = p.y - a.p.y
  if (a.modo === 'tamanho') w.setBounds({ ...a.b, width: Math.max(140, a.b.width + dx), height: Math.max(90, a.b.height + dy) })
  else w.setBounds({ ...a.b, x: a.b.x + dx, y: a.b.y + dy })
  if (fase === 'fim') { arrastes.delete(id); writePrefs({ widgetPos: { ...(readPrefs().widgetPos ?? {}), [id]: w.getBounds() } }) }
})
ipcMain.handle('kairotec:widget-tamanho', (_e, id, escala) => {
  const c = listaWidgets().find(x => x.id === id); if (!c) return
  const t = TAM_WJ[c.tipo] ?? [300, 200], k = Math.min(2, Math.max(0.5, Number(escala) || 1))
  const w = wjs.get(id), size = { width: Math.round(t[0] * k), height: Math.round(t[1] * k) }
  if (w && !w.isDestroyed()) { w.setBounds({ ...w.getBounds(), ...size }); writePrefs({ widgetPos: { ...(readPrefs().widgetPos ?? {}), [id]: w.getBounds() } }) }
  else { const pos = (readPrefs().widgetPos ?? {})[id]; if (pos) writePrefs({ widgetPos: { ...readPrefs().widgetPos, [id]: { ...pos, ...size } } }) }
})
// o widget muda a própria configuração (texto da anotação, travar posição) e a janela principal guarda nos dados
ipcMain.on('kairotec:widget-muda', (_e, id, patch) => {
  if (!patch || typeof patch !== 'object') return
  const p = {}
  if (typeof patch.texto === 'string') p.texto = patch.texto.slice(0, 20000)
  if (typeof patch.travado === 'boolean') p.travado = patch.travado
  if (!Object.keys(p).length) return
  writePrefs({ widgets: listaWidgets().map(c => c.id === id ? { ...c, ...p } : c) })
  const c = listaWidgets().find(x => x.id === id); if (c && 'travado' in p) wjs.get(id)?.webContents.send('kairotec:widget-cfg', c)
  win?.webContents.send('kairotec:widget-patch', id, p)
})
ipcMain.on('kairotec:widget-fechar', (_e, id) => {
  writePrefs({ widgets: listaWidgets().map(c => c.id === id ? { ...c, ativo: false } : c) }); sincWidgets()
  win?.webContents.send('kairotec:widget-off', id)
})
// Ditado: aperta Win+H (ditado do próprio Windows) com o campo do app em foco, para começar a ouvir com um clique
const PS_WINH = "$s='[DllImport(\"user32.dll\")] public static extern void keybd_event(byte b, byte s, uint f, UIntPtr e);'; $k=Add-Type -MemberDefinition $s -Name K -Namespace W -PassThru; $k::keybd_event(0x5B,0,0,[UIntPtr]::Zero); $k::keybd_event(0x48,0,0,[UIntPtr]::Zero); Start-Sleep -Milliseconds 40; $k::keybd_event(0x48,0,2,[UIntPtr]::Zero); $k::keybd_event(0x5B,0,2,[UIntPtr]::Zero)"
ipcMain.handle('kairotec:ditado', () => new Promise(res => {
  if (process.platform !== 'win32') return res({ ok: false })
  try { win?.focus() } catch { /* ignore */ }
  const enc = Buffer.from(PS_WINH, 'utf16le').toString('base64')
  execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', enc], { timeout: 15000, windowsHide: true }, err => res({ ok: !err }))
}))
// fotos: só lê imagens da pasta que você escolheu na janela do Windows (nada de caminho vindo da página)
const IMG = /\.(jpe?g|png|webp|gif|bmp)$/i, MIME = { jpg: 'jpeg', jpeg: 'jpeg', png: 'png', webp: 'webp', gif: 'gif', bmp: 'bmp' }
const fotosDe = id => { const lista = (readPrefs().fotosLista ?? {})[id]; if (Array.isArray(lista) && lista.length) return lista.filter(f => IMG.test(f) && fs.existsSync(f)); const dir = (readPrefs().fotosPasta ?? {})[id]; if (!dir) return []; try { return fs.readdirSync(dir).filter(f => IMG.test(f)).sort().map(f => path.join(dir, f)) } catch { return [] } }
ipcMain.handle('kairotec:fotos-pasta', async (_e, id) => {
  const r = await dialog.showOpenDialog(win, { title: 'Escolha a pasta de fotos', properties: ['openDirectory'] })
  if (r.canceled || !r.filePaths[0]) return null
  writePrefs({ fotosPasta: { ...(readPrefs().fotosPasta ?? {}), [id]: r.filePaths[0] }, fotosLista: { ...(readPrefs().fotosLista ?? {}), [id]: [] } })
  wjs.get(id)?.webContents.send('kairotec:widget-cfg', listaWidgets().find(c => c.id === id))
  return { pasta: r.filePaths[0], total: fotosDe(id).length }
})
ipcMain.handle('kairotec:fotos-arquivos', async (_e, id) => {
  const r = await dialog.showOpenDialog(win, { title: 'Escolha as fotos', properties: ['openFile', 'multiSelections'], filters: [{ name: 'Imagens', extensions: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp'] }] })
  if (r.canceled || !r.filePaths.length) return null
  writePrefs({ fotosLista: { ...(readPrefs().fotosLista ?? {}), [id]: r.filePaths.filter(f => IMG.test(f)).slice(0, 500) } })
  wjs.get(id)?.webContents.send('kairotec:widget-cfg', listaWidgets().find(c => c.id === id))
  return { pasta: '', total: fotosDe(id).length }
})
ipcMain.handle('kairotec:foto', (_e, id, i) => {
  const fotos = fotosDe(id); if (!fotos.length) return null
  const f = fotos[Math.abs(Number(i) || 0) % fotos.length]
  try {
    if (fs.statSync(f).size > 15 * 1024 * 1024) return null
    const ext = path.extname(f).slice(1).toLowerCase()
    return { url: `data:image/${MIME[ext] ?? 'jpeg'};base64,${fs.readFileSync(f).toString('base64')}`, total: fotos.length }
  } catch { return null }
})

/** Print da tela onde está o mouse: esconde o Kairotec, fotografa e manda a imagem (JPEG) para virar nota. */
async function capturarTela() {
  if (!win) return
  try {
    const visivel = win.isVisible() && !win.isMinimized()
    if (visivel) { win.hide(); await new Promise(r => setTimeout(r, 250)) }
    const tela = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
    const { width, height } = tela.size, f = Math.min(1, 1600 / width)
    const fontes = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: Math.round(width * f * tela.scaleFactor), height: Math.round(height * f * tela.scaleFactor) } })
    const fonte = fontes.find(x => x.display_id === String(tela.id)) ?? fontes[0]
    show()
    if (!fonte) return
    const img = fonte.thumbnail.getSize().width > 1600 ? fonte.thumbnail.resize({ width: 1600 }) : fonte.thumbnail
    win.webContents.send('kairotec:print', `data:image/jpeg;base64,${img.toJPEG(78).toString('base64')}`)
  } catch (e) { show(); console.error('print', e) }
}

function setupTray() {
  if (!tray) { tray = new Tray(nativeImage.createFromPath(ICON).resize({ width: 16, height: 16 })); tray.setToolTip('Kairotec'); tray.on('click', show) }
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Abrir Kairotec', click: show },
    { label: 'Nova tarefa… (Ctrl+Alt+K)', click: () => { show(); win.webContents.send('kairotec:quick') } },
    { label: 'Falar com a Kai (Ctrl+Alt+J)', click: () => { show(); win.webContents.send('kairotec:go', 'kai-conversa') } },
    { label: 'Janela flutuante (Ctrl+Alt+M)', click: toggleMini },
    { label: 'Print da tela para nota (Ctrl+Alt+S)', click: capturarTela },
    { type: 'separator' },
    { label: widget ? 'Esconder o recibo do canto' : 'Recibo do dia no canto da tela', click: () => { if (widget) esconderWidget(); else mostrarWidget(true) } },
    { label: 'Recibo toda manhã', type: 'checkbox', checked: widgetManha(), click: i => { writePrefs({ widgetManha: i.checked }); if (!i.checked) esconderWidget() } },
    { type: 'separator' },
    { label: 'Sair', click: () => { quitting = true; app.quit() } },
  ]))
}

// ---------- integrações chamadas pela interface ----------
// Abrir pastas/arquivos ligados às entregas (caminho local ou link do OneDrive/SharePoint)
ipcMain.handle('kairotec:open', async (_e, target) => {
  if (typeof target !== 'string' || !target) return { ok: false }
  if (/^https:\/\//i.test(target)) { await shell.openExternal(target); return { ok: true } }
  if (/^[a-z]+:/i.test(target) && !/^[a-z]:[\\/]/i.test(target)) return { ok: false, error: 'Endereço não permitido' }
  if (/\.(exe|bat|cmd|com|ps1|vbs|vbe|js|jse|wsf|wsh|msi|msp|scr|lnk|hta|cpl|reg|jar)$/i.test(target)) return { ok: false, error: 'Por segurança, o Kairotec não abre programas' }
  const err = await shell.openPath(target)
  return err ? { ok: false, error: err } : { ok: true }
})

// Backup automático: Documentos\Kairotec\Backups ou a pasta escolhida (ex.: OneDrive); guarda os 12 mais recentes
const pastaBackup = () => { const p = readPrefs().backupPasta; return p && fs.existsSync(p) ? p : path.join(app.getPath('documents'), 'Kairotec', 'Backups') }
ipcMain.handle('kairotec:backup', async (_e, json) => {
  try {
    if (typeof json !== 'string' || json.length > 50e6) return { ok: false }
    const dir = pastaBackup(); fs.mkdirSync(dir, { recursive: true })
    const name = `kairotec-backup-${new Date().toISOString().slice(0, 10)}.json`
    fs.writeFileSync(path.join(dir, name), json)
    const old = fs.readdirSync(dir).filter(f => /^kairotec-backup-.*\.json$/.test(f)).sort().reverse().slice(12)
    old.forEach(f => { try { fs.unlinkSync(path.join(dir, f)) } catch { /* ignore */ } })
    return { ok: true, dir }
  } catch (e) { return { ok: false, error: String(e.message || e) } }
})
// Cofre do Windows (DPAPI) para tokens e chaves: só este usuário, neste PC, consegue decifrar.
ipcMain.on('kairotec:cifrar', (e, t) => { try { e.returnValue = safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(String(t)).toString('base64') : null } catch { e.returnValue = null } })
ipcMain.on('kairotec:decifrar', (e, b) => { try { e.returnValue = safeStorage.decryptString(Buffer.from(String(b), 'base64')) } catch { e.returnValue = null } })
ipcMain.handle('kairotec:backup-dir', () => shell.openPath(pastaBackup()))
ipcMain.handle('kairotec:backup-escolher', async (_e, limpar) => {
  if (limpar) { writePrefs({ backupPasta: undefined }); return pastaBackup() }
  const r = await dialog.showOpenDialog(win, { title: 'Pasta para os backups (ex.: OneDrive)', properties: ['openDirectory', 'createDirectory'], defaultPath: pastaBackup() })
  if (r.canceled || !r.filePaths[0]) return null
  writePrefs({ backupPasta: r.filePaths[0] }); return r.filePaths[0]
})
ipcMain.handle('kairotec:backup-pasta', () => pastaBackup())
ipcMain.on('kairotec:zoom', (_e, z) => { const f = Number(z); if (win && f >= .7 && f <= 1.6) win.webContents.setZoomFactor(f) })

ipcMain.handle('kairotec:prefs', (_e, p) => {
  if (p) {
    writePrefs(p)
    if ('startup' in p) app.setLoginItemSettings({ openAtLogin: !!p.startup, args: ['--oculto'] })
    if (p.bg && win) { try { win.setTitleBarOverlay({ color: p.bg, symbolColor: p.fg }); win.setBackgroundColor(p.bg) } catch { /* ignore */ } }
  }
  return { ...readPrefs(), startup: app.getLoginItemSettings().openAtLogin, version: app.getVersion() }
})

// Agenda do Outlook (Outlook clássico instalado). Lê de 7 dias atrás até 90 dias à frente, incluindo séries.
const PS_OUTLOOK = `
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
try { $ol = [Runtime.InteropServices.Marshal]::GetActiveObject('Outlook.Application') } catch { $ol = New-Object -ComObject Outlook.Application }
$cal = $ol.GetNamespace('MAPI').GetDefaultFolder(9)
$items = $cal.Items; $items.IncludeRecurrences = $true; $items.Sort('[Start]')
$from = (Get-Date).Date.AddDays(-7); $to = (Get-Date).Date.AddDays(90)
$f = "[Start] >= '" + $from.ToString('g') + "' AND [Start] <= '" + $to.ToString('g') + "'"
$out = New-Object System.Collections.ArrayList
foreach ($i in $items.Restrict($f)) {
  if ($out.Count -ge 1500) { break }
  [void]$out.Add([pscustomobject]@{ id = [string]$i.GlobalAppointmentID; subject = [string]$i.Subject; start = $i.Start.ToString('yyyy-MM-ddTHH:mm'); end = $i.End.ToString('yyyy-MM-ddTHH:mm'); location = [string]$i.Location; allDay = [bool]$i.AllDayEvent; busy = [int]$i.BusyStatus })
}
ConvertTo-Json -InputObject @($out) -Compress -Depth 3
`
// stderr do PowerShell vem em CLIXML (com mensagens de progresso): fica só com o texto dos erros
function limparPs(t) {
  if (!/CLIXML|<Objs/.test(t)) return t.trim()
  const erros = [...t.matchAll(/<S S="Error">([\s\S]*?)<\/S>/g)].map(m => m[1])
  return erros.join('').replace(/_x000D__x000A_/g, ' ').replace(/_x([0-9A-F]{4})_/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()
}
ipcMain.handle('kairotec:outlook', () => new Promise(resolve => {
  if (process.platform !== 'win32') return resolve({ ok: false, error: 'Disponível só no Windows com o Outlook instalado.' })
  const enc = Buffer.from(PS_OUTLOOK, 'utf16le').toString('base64')
  execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', enc], { timeout: 90000, maxBuffer: 32 * 1024 * 1024, windowsHide: true }, (err, stdout, stderr) => {
    const out = String(stdout || '').trim()
    // às vezes o PowerShell sai com erro só por causa do aviso "Preparing modules for first use" — se veio a lista, vale
    if (out.startsWith('[')) { try { return resolve({ ok: true, items: JSON.parse(out) }) } catch { /* segue para o erro */ } }
    if (err) {
      const msg = limparPs(String(stderr || '')) || err.message
      return resolve({ ok: false, error: /80040154|80080005|ComObject|Outlook\.Application|classe n[aã]o registrada|class not registered/i.test(msg) ? 'Não encontrei o Outlook clássico aberto neste computador. Abra o Outlook e tente de novo. (O "novo Outlook" não permite leitura direta — use a assinatura de link .ics.)' : msg.slice(0, 300) })
    }
    try { resolve({ ok: true, items: JSON.parse(out || '[]') }) } catch { resolve({ ok: false, error: 'Resposta inesperada do Outlook.' }) }
  })
}))

// Requisições sem o bloqueio de navegador (CORS): links de calendário e Microsoft (HTTPS).
ipcMain.handle('kairotec:fetch', async (_e, { url, method = 'GET', headers = {}, body, bodyBase64, wantBase64 }) => {
  if (typeof url !== 'string' || (!url.startsWith('https://'))) return { ok: false, status: 0, text: 'Destino não permitido' }
  try {
    const r = await net.fetch(url, { method, headers, body: bodyBase64 ? Buffer.from(bodyBase64, 'base64') : body })
    if (wantBase64) return { ok: r.ok, status: r.status, text: '', base64: Buffer.from(await r.arrayBuffer()).toString('base64') }
    return { ok: r.ok, status: r.status, text: await r.text() }
  } catch (e) { return { ok: false, status: 0, text: String(e.message || e) } }
})

// ---------- atualização automática (GitHub Releases) ----------
// botão "Atualizar o app" em Ajustes: procura agora, baixa e avisa; se já baixou, reinicia
let atualizador = null, baixada = null
// cérebro da Kai rodando no próprio PC (ver cerebro.cjs)
ipcMain.handle('kairotec:cerebro-estado', () => cerebro.estado())
ipcMain.handle('kairotec:cerebro-baixar', () => cerebro.baixar())
ipcMain.handle('kairotec:cerebro-arquivo', () => cerebro.escolherArquivo())
ipcMain.handle('kairotec:cerebro-conversar', (e, msgs, opts) => cerebro.conversar(Array.isArray(msgs) ? msgs : [], opts || {},
  opts?.aosPoucos ? t => { if (!e.sender.isDestroyed()) e.sender.send('kairotec:cerebro-pedaco', t) } : undefined))
ipcMain.handle('kairotec:cerebro-desligar', () => cerebro.descarregar())
ipcMain.handle('kairotec:cerebro-aquecer', (_e, instrucoes) => cerebro.aquecer(typeof instrucoes === 'string' ? instrucoes : undefined))
ipcMain.handle('kairotec:procurar-update', async () => {
  const atual = app.getVersion()
  if (!atualizador) return { estado: 'dev', atual }
  if (baixada) return { estado: 'pronta', versao: baixada, atual }
  try {
    const r = await atualizador.checkForUpdates()
    const v = r?.updateInfo?.version
    const nova = typeof r?.isUpdateAvailable === 'boolean' ? r.isUpdateAvailable : !!v && v !== atual
    return nova ? { estado: 'nova', versao: v, atual } : { estado: 'atual', atual }
  } catch (e) { return { estado: 'erro', erro: String((e && e.message) || e).slice(0, 200), atual } }
})
function setupUpdates() {
  if (!app.isPackaged) return
  const { autoUpdater } = require('electron-updater')
  atualizador = autoUpdater
  autoUpdater.on('update-downloaded', info => { baixada = info.version })
  autoUpdater.logger = null // o atualizador escrevia no console (causa do erro EPIPE)
  autoUpdater.autoDownload = true
  autoUpdater.autoInstallOnAppQuit = true
  autoUpdater.on('update-downloaded', info => win?.webContents.send('kairotec:update-ready', info.version))
  // falha ao procurar/baixar: vai para Ajustes → Diagnóstico (antes era engolida em silêncio)
  autoUpdater.on('error', e => win?.webContents.send('kairotec:update-error', String((e && e.message) || e).slice(0, 500)))
  ipcMain.on('kairotec:restart', () => { quitting = true; autoUpdater.quitAndInstall() })
  const check = () => autoUpdater.checkForUpdates().catch(() => { /* offline */ })
  check(); setInterval(check, 30 * 60 * 1000)
}
