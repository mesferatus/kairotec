/*
 * Coisas do app Android:
 *  • botão voltar: fecha janelas, depois volta para o Início, e só então minimiza o app
 *  • aviso quando sai um APK novo (compara a data do APK instalado com a do Release "android")
 */
import { Capacitor } from '@capacitor/core'
import { App } from '@capacitor/app'

const isNative = () => { try { return Capacitor.isNativePlatform() } catch { return false } }
export const APK_URL = 'https://github.com/mesferatus/kairotec/releases/download/android/Kairotec.apk'

/** Liga o botão voltar. `back()` devolve true se tratou (fechou algo ou mudou de tela). */
export function onBackButton(back: () => boolean) {
  if (!isNative()) return () => {}
  const h = App.addListener('backButton', () => { if (!back()) App.minimizeApp() })
  return () => { h.then(x => x.remove()) }
}

/** Há APK mais novo que o instalado? (o CI grava a data da compilação no versionName) */
export async function apkUpdateAvailable(): Promise<boolean> {
  if (!isNative()) return false
  try {
    // instalado pela Play Store: quem atualiza é a loja, não o aviso do APK
    const { Preferences } = await import('@capacitor/preferences')
    if ((await Preferences.get({ key: 'loja' })).value === '1') return false
    const k = 'kairotec:apk-check', last = +(localStorage.getItem(k) ?? 0)
    if (Date.now() - last < 6 * 36e5) return false
    localStorage.setItem(k, String(Date.now()))
    // APKs antigos não têm o plugin App nem versão com data: são sempre "velhos"
    let built = NaN
    try { built = Date.parse((await App.getInfo()).version) } catch { /* plugin ausente = APK antigo */ }
    if (isNaN(built)) return true
    const r = await fetch('https://api.github.com/repos/mesferatus/kairotec/releases/tags/android')
    if (!r.ok) return false
    const rel = await r.json() as { assets?: { name: string; updated_at: string }[] }
    const a = rel.assets?.find(x => x.name.endsWith('.apk'))
    return !!a && Date.parse(a.updated_at) - built > 30 * 60000
  } catch { return false }
}

/** Tela pedida por um atalho do ícone (assistente | nova | agenda). Lido uma vez. */
export async function takeShortcut(): Promise<string | null> {
  // app instalado pelo navegador (atalhos do ícone do PWA): ?atalho=nova
  if (!isNative()) {
    const q = new URLSearchParams(location.search), a = q.get('atalho')
    if (a) { q.delete('atalho'); history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash) }
    return a
  }
  try {
    const { Preferences } = await import('@capacitor/preferences')
    const { value } = await Preferences.get({ key: 'atalho' })
    if (value) await Preferences.remove({ key: 'atalho' })
    return value
  } catch { return null }
}

/** Texto compartilhado de outro app (Android → Compartilhar → Kairotec). Lido uma vez e apagado. */
export async function takeShared(): Promise<string | null> {
  if (!isNative()) return null
  try {
    const { Preferences } = await import('@capacitor/preferences')
    const { value } = await Preferences.get({ key: 'shared' })
    if (!value) return null
    await Preferences.remove({ key: 'shared' })
    return value
  } catch { return null }
}

/** Foto ou PDF compartilhado de outro app (Android → Compartilhar → Kairotec). Lido uma vez e apagado. */
export async function takeSharedFile(): Promise<File | null> {
  if (!isNative()) return null
  try {
    const { Preferences } = await import('@capacitor/preferences')
    const { value } = await Preferences.get({ key: 'sharedFile' })
    if (!value) return null
    await Preferences.remove({ key: 'sharedFile' })
    const j = JSON.parse(value) as { name: string; mime: string; b64: string }
    const bin = atob(j.b64), bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    return new File([bytes], j.name || 'arquivo', { type: j.mime || 'application/octet-stream' })
  } catch { return null }
}

/** Tamanho de fonte do celular (gravado pelo app Android): o texto das notas acompanha. */
export function seguirFonteDoCelular() {
  if (!isNative()) return () => {}
  const ler = async () => {
    try {
      const { Preferences } = await import('@capacitor/preferences')
      const k = parseFloat((await Preferences.get({ key: 'escalaFonte' })).value ?? '')
      if (k > .5 && k < 3) document.documentElement.style.setProperty('--escala-sistema', String(k))
    } catch { /* APK antigo */ }
  }
  void ler()
  const h = App.addListener('resume', () => { setTimeout(ler, 300) })
  return () => { h.then(x => x.remove()) }
}

/** Sessões de foco feitas pelo widget do Android com o app fechado. Lidas uma vez e apagadas. */
export async function takeFocoWidget(): Promise<{ start: string; end: string }[]> {
  if (!isNative()) return []
  try {
    const { Preferences } = await import('@capacitor/preferences')
    const { value } = await Preferences.get({ key: 'focoWidgetFeito' })
    if (!value || value === '[]') return []
    await Preferences.remove({ key: 'focoWidgetFeito' })
    const l = JSON.parse(value) as { start: string; end: string }[]
    return Array.isArray(l) ? l.filter(s => s?.start && s?.end) : []
  } catch { return [] }
}

/** Várias fotos compartilhadas de uma vez (Android). Lidas uma vez e apagadas: viram data URLs. */
export async function takeSharedFotos(): Promise<string[]> {
  if (!isNative()) return []
  try {
    const { Preferences } = await import('@capacitor/preferences')
    const { value } = await Preferences.get({ key: 'sharedFiles' })
    if (!value) return []
    await Preferences.remove({ key: 'sharedFiles' })
    const l = JSON.parse(value) as { mime: string; b64: string }[]
    return l.map(f => `data:${f.mime};base64,${f.b64}`)
  } catch { return [] }
}
