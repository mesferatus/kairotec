/** Dados do widget do Android (tela inicial): saudação + tarefas de hoje. Só roda no app Android. */
import { Capacitor } from '@capacitor/core'
import type { Data } from './types'
import { eventsOn } from './recur'

let last = ''
const eventsBetween = (d: Data, a: string, b: string) => {
  const out: { t: string; d: string; s: string }[] = []
  for (let x = new Date(a + 'T12:00'); x.toISOString().slice(0, 10) <= b; x.setDate(x.getDate() + 1)) {
    const ds = x.toISOString().slice(0, 10)
    eventsOn(d.events, ds).sort((p, q) => p.start.localeCompare(q.start)).forEach(e => out.push({ t: e.title, d: ds, s: e.start }))
  }
  return out
}
export function marcasDoMes(d: Data, now: Date): Record<string, string> {
  const y = now.getFullYear(), m = now.getMonth(), n = new Date(y, m + 1, 0).getDate(), out: Record<string, string> = {}
  for (let i = 1; i <= n; i++) {
    const ds = `${y}-${String(m + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`
    const e = eventsOn(d.events, ds).length > 0, k = d.tasks.some(x => x.status !== 'done' && x.due === ds)
    if (e || k) out[ds] = (e ? 'e' : '') + (k ? 't' : '')
  }
  return out
}
export async function updateWidget(d: Data) {
  try {
    if (!Capacitor.isNativePlatform()) return
    const now = new Date(), t = now.toISOString().slice(0, 10), h = now.getHours()
    const hoje = d.tasks.filter(x => x.status !== 'done' && x.due && x.due <= t).sort((a, b) => (a.due ?? '').localeCompare(b.due ?? ''))
    const lim = new Date(now.getTime() + 14 * 864e5).toISOString().slice(0, 10)
    const atras = hoje.filter(x => x.due! < t).length
    const payload = JSON.stringify({
      hello: `${h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'}${d.settings.userName ? `, ${d.settings.userName.split(' ')[0]}` : ''}!`,
      sub: hoje.length ? `${hoje.length} para hoje${atras ? ` · ${atras} atrasada${atras > 1 ? 's' : ''}` : ''}` : 'Dia livre ✿',
      tasks: hoje.map(x => x.title),
      // o widget recalcula sozinho a partir disto (próximos 14 dias)
      name: d.settings.userName?.split(' ')[0] ?? '',
      items: d.tasks.filter(x => x.status !== 'done' && x.due && x.due <= lim).sort((a, b) => a.due!.localeCompare(b.due!)).slice(0, 60).map(x => ({ t: x.title, d: x.due })),
      events: eventsBetween(d, t, lim).slice(0, 60),
      // widget do mês: quais dias têm evento (e) e/ou entrega (t)
      marcas: marcasDoMes(d, now),
    })
    if (payload === last) return
    last = payload
    const { Preferences } = await import('@capacitor/preferences')
    await Preferences.set({ key: 'widget', value: payload })
  } catch { /* fora do Android */ }
}

let ultLugares = ''
/** Lembretes por lugar pendentes vão para o Android, que avisa ao chegar mesmo com o app fechado. */
export async function lugaresParaAndroid(d: Data) {
  try {
    if (!Capacitor.isNativePlatform()) return
    const lugares = d.settings.lugares ?? []
    const l = (d.lembretes ?? []).filter(x => !x.done && x.lugar).flatMap(x => { const g = lugares.find(y => y.id === x.lugar); return g ? [{ id: x.id, texto: x.texto, lat: g.lat, lon: g.lon, raio: g.raio }] : [] })
    const v = JSON.stringify(l); if (v === ultLugares) return; ultLugares = v
    const { Preferences } = await import('@capacitor/preferences')
    await Preferences.set({ key: 'lugaresAlerta', value: v })
  } catch { /* fora do Android */ }
}

/** Ids dos lembretes por lugar que o Android já avisou com o app fechado. Lidos uma vez e apagados. */
export async function lugaresJaAvisados(): Promise<string[]> {
  try {
    if (!Capacitor.isNativePlatform()) return []
    const { Preferences } = await import('@capacitor/preferences')
    const { value } = await Preferences.get({ key: 'lugaresDisparados' })
    if (!value) return []
    await Preferences.remove({ key: 'lugaresDisparados' })
    return JSON.parse(value) as string[]
  } catch { return [] }
}
