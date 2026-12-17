// Kairotec · app de desktop (Windows)
// - Carrega o app empacotado por um protocolo próprio (app://kairotec)
// - Lembra tamanho/posição da janela, ícone na bandeja, inicia com o Windows
// - Atalho global Ctrl+Alt+K para criar algo de qualquer lugar
// - Lê a agenda do Outlook instalado (sem senha, pelo próprio Windows)
// - Busca APIs sem o bloqueio de navegador (Notion, links .ics) — só HTTPS
// - Atualiza sozinho pelos Releases do GitHub
const { app, BrowserWindow, protocol, net, shell, ipcMain, Menu, Tray, globalShortcut, nativeImage, screen, safeStorage } = require('electron')
const path = require('node:path')
const fs = require('node:fs')
const { pathToFileURL } = require('node:url')
const { execFile } = require('node:child_process')

// No Windows o app abre sem terminal: escrever no console dá "EPIPE: broken pipe" e uma janela de erro.
// Ignora falhas de escrita no console e nunca mostra erro por isso.
for (const s of [process.stdout, process.stderr]) s?.on?.('error', () => {})
for (const k of ['log', 'info', 'warn', 'error', 'debug']) { const f = console[k].bind(console); console[k] = (...a) => { try { f(...a) } catch { /* sem console */ } } }
process.on('uncaughtException', e => { if (e && (e.code === 'EPIPE' || /EPIPE|broken pipe/i.test(String(e.message)))) return; try { require('electron').dialog.showErrorBox('Kairotec', String(e?.stack || e)) } catch { /* ignore */ } })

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
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' } })
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://')) { e.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url) } })
  const save = () => { if (!win.isMaximized() && !win.isMinimized()) writePrefs({ bounds: win.getBounds() }); writePrefs({ maximized: win.isMaximized() }) }
  win.on('resize', save); win.on('move', save)
  win.on('close', e => { if (!quitting && readPrefs().tray !== false) { e.preventDefault(); win.hide() } })
  win.loadURL('app://kairotec/')
}
const show = () => { if (!win) return; if (win.isMinimized()) win.restore(); win.show(); win.focus() }

if (!app.requestSingleInstanceLock()) app.quit()
else app.on('second-instance', show)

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
  setupTray()
  globalShortcut.register('Control+Alt+K', () => { show(); win.webContents.send('kairotec:quick') })
  globalShortcut.register('Control+Alt+J', () => { show(); win.webContents.send('kairotec:go', 'assistente') })
  globalShortcut.register('Control+Alt+M', toggleMini)
  setupUpdates()
  setTimeout(checarManha, 4000); setInterval(checarManha, 5 * 60 * 1000)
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
function widgetBounds() {
  const wa = screen.getPrimaryDisplay().workArea, w = 360, h = Math.min(wa.height - 16, 860)
  return { width: w, height: h, x: wa.x + wa.width - w - 8, y: wa.y + 8 }
}
function createWidget(imprimir) {
  widget = new BrowserWindow({
    ...widgetBounds(), frame: false, transparent: true, resizable: false, movable: false, minimizable: false, maximizable: false,
    fullscreenable: false, skipTaskbar: true, show: false, title: 'Kairotec · recibo do dia', icon: ICON, backgroundColor: '#00000000',
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true },
  })
  widget.setAlwaysOnTop(!!readPrefs().widgetFixo, 'floating')
  widget.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' } })
  widget.webContents.on('will-navigate', e => e.preventDefault())
  widget.once('ready-to-show', () => { widget?.showInactive(); setupTray() })
  widget.on('closed', () => { widget = null; if (!quitting && tray) setupTray() })
  widget.loadURL(`app://kairotec/?widget=1${imprimir ? '&imprimir=1' : ''}`)
}
function mostrarWidget(imprimir = false) {
  if (widget) { widget.setBounds(widgetBounds()); widget.showInactive(); if (imprimir) widget.webContents.send('kairotec:widget-print'); return }
  createWidget(imprimir)
}
const esconderWidget = () => { if (widget) widget.close() }
// toda manhã (a partir das 6h), na primeira vez que o PC estiver ligado com o app aberto
function checarManha() {
  if (!widgetManha() || new Date().getHours() < 6) return
  const d = hoje(); if (readPrefs().widgetDia === d) return
  writePrefs({ widgetDia: d }); mostrarWidget(true)
}
ipcMain.handle('kairotec:widget', (_e, p = {}) => {
  if ('manha' in p) writePrefs({ widgetManha: !!p.manha })
  if ('fixo' in p) { writePrefs({ widgetFixo: !!p.fixo }); widget?.setAlwaysOnTop(!!p.fixo, 'floating') }
  if (p.mostrar) mostrarWidget(true)
  if (p.esconder) esconderWidget()
  if (p.abrir) show()
  setupTray()
  return { manha: widgetManha(), visivel: !!widget }
})

function setupTray() {
  if (!tray) { tray = new Tray(nativeImage.createFromPath(ICON).resize({ width: 16, height: 16 })); tray.setToolTip('Kairotec'); tray.on('click', show) }
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Abrir Kairotec', click: show },
    { label: 'Nova tarefa… (Ctrl+Alt+K)', click: () => { show(); win.webContents.send('kairotec:quick') } },
    { label: 'Falar com a Kai (Ctrl+Alt+J)', click: () => { show(); win.webContents.send('kairotec:go', 'assistente') } },
    { label: 'Janela flutuante (Ctrl+Alt+M)', click: toggleMini },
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

// Backup automático: Documentos\Kairotec\Backups (guarda os 12 mais recentes)
ipcMain.handle('kairotec:backup', async (_e, json) => {
  try {
    if (typeof json !== 'string' || json.length > 50e6) return { ok: false }
    const dir = path.join(app.getPath('documents'), 'Kairotec', 'Backups'); fs.mkdirSync(dir, { recursive: true })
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
ipcMain.handle('kairotec:backup-dir', () => shell.openPath(path.join(app.getPath('documents'), 'Kairotec', 'Backups')))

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
ipcMain.handle('kairotec:outlook', () => new Promise(resolve => {
  if (process.platform !== 'win32') return resolve({ ok: false, error: 'Disponível só no Windows com o Outlook instalado.' })
  const enc = Buffer.from(PS_OUTLOOK, 'utf16le').toString('base64')
  execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', enc], { timeout: 90000, maxBuffer: 32 * 1024 * 1024, windowsHide: true }, (err, stdout, stderr) => {
    if (err) {
      const msg = String(stderr || err.message)
      return resolve({ ok: false, error: /80040154|ComObject|Outlook\.Application/i.test(msg) ? 'Não encontrei o Outlook clássico neste computador. (O "novo Outlook" não permite leitura direta — use a assinatura de link .ics.)' : msg.slice(0, 300) })
    }
    try { resolve({ ok: true, items: JSON.parse(stdout.trim() || '[]') }) } catch { resolve({ ok: false, error: 'Resposta inesperada do Outlook.' }) }
  })
}))

// Requisições sem o bloqueio de navegador (CORS): Notion e links de calendário (HTTPS).
ipcMain.handle('kairotec:fetch', async (_e, { url, method = 'GET', headers = {}, body, bodyBase64, wantBase64 }) => {
  if (typeof url !== 'string' || (!url.startsWith('https://'))) return { ok: false, status: 0, text: 'Destino não permitido' }
  try {
    const r = await net.fetch(url, { method, headers, body: bodyBase64 ? Buffer.from(bodyBase64, 'base64') : body })
    if (wantBase64) return { ok: r.ok, status: r.status, text: '', base64: Buffer.from(await r.arrayBuffer()).toString('base64') }
    return { ok: r.ok, status: r.status, text: await r.text() }
  } catch (e) { return { ok: false, status: 0, text: String(e.message || e) } }
})

// ---------- atualização automática (GitHub Releases) ----------
function setupUpdates() {
  if (!app.isPackaged) return
  const { autoUpdater } = require('electron-updater')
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
