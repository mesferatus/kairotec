import { Capacitor } from '@capacitor/core'
import { lembretesNoLugar } from './lugar'
import { eventsOn } from './recur'
import { useEffect } from 'react'
import type { Data, RotinaAgenda } from './types'
import { iso, toMin } from './date'

/** Está no meio de um compromisso agora? (para o "não perturbe em reunião") */
export function emReuniao(data: Data, now = new Date()) {
  if (!data.settings.naoPerturbeReuniao) return false
  const m = now.getHours() * 60 + now.getMinutes()
  return eventsOn(data.events, iso(now)).some(e => !e.ateDia && toMin(e.start) <= m && m < toMin(e.end))
}

/** Notificação com botões de ação (Feito / Adiar 1h) quando o navegador permite; senão, simples. */
export async function notify(title: string, body: string, tag: string, data?: Record<string, string>) {
  try {
    // .exe: notificação do Windows com botões Concluir / Adiar 1 h
    const dk = window.kairotecDesktop; if (dk?.notificar) { dk.notificar(title, body, data); return }
    if (!('Notification' in window) || Notification.permission !== 'granted') return
    const reg = await navigator.serviceWorker?.getRegistration()
    if (reg) { await reg.showNotification(title, { body, tag, icon: '/icon-192.png', data, actions: data ? [{ action: 'feito', title: '✅ Feito' }, { action: 'adiar', title: '⏰ Adiar 1h' }] : [] } as NotificationOptions); return }
    new Notification(title, { body, tag, icon: '/icon-192.png' })
  } catch { /* ignore */ }
}
/** Ação tocada numa notificação (navegador ou app Android) → evento "kairotec:notif" na janela. */
export function listenNotifActions() {
  const emit = (action: string, data: Record<string, string>) => window.dispatchEvent(new CustomEvent('kairotec:notif', { detail: { action, data } }))
  window.kairotecDesktop?.onNotif?.(v => emit(v.action, v.data ?? {}))
  navigator.serviceWorker?.addEventListener('message', e => { if (e.data?.type === 'kairotec:notif') emit(e.data.action, e.data.data ?? {}) })
  const m = location.hash.match(/notif=([^&]+)/)
  if (m) { try { const x = JSON.parse(decodeURIComponent(m[1])); setTimeout(() => emit(x.action, x.data ?? {}), 1500) } catch { /* ignore */ } history.replaceState(null, '', location.pathname + location.search) }
  if (Capacitor.isNativePlatform()) import('@capacitor/local-notifications').then(({ LocalNotifications }) => {
    LocalNotifications.registerActionTypes({ types: [{ id: 'kai', actions: [{ id: 'feito', title: '✅ Feito' }, { id: 'adiar', title: '⏰ Adiar 1h' }] }] }).catch(() => {})
    LocalNotifications.addListener('localNotificationActionPerformed', a => emit(a.actionId === 'tap' ? 'abrir' : a.actionId, (a.notification.extra ?? {}) as Record<string, string>))
  }).catch(() => {})
}

/** Lembretes do navegador: 10 min antes de eventos e resumo das entregas do dia (uma vez por dia). */
export function useReminders(data: Data) {
  useEffect(() => {
    if (!data.settings.reminders || !('Notification' in window) || Notification.permission !== 'granted') return
    const seen = (k: string) => { try { if (localStorage.getItem(k)) return true; localStorage.setItem(k, '1') } catch { /* ignore */ } return false }
    const tick = () => {
      const now = new Date(), today = iso(now), m = now.getHours() * 60 + now.getMinutes()
      for (const e of eventsOn(data.events, today)) {
        const diff = toMin(e.start) - m
        if (e.date === today && diff >= 0 && diff <= 10 && !seen(`kt:rem:${e.id}:${today}`))
          notify(`Em ${diff} min · ${e.title}`, `${e.start}–${e.end}${e.location ? ` · ${e.location}` : ''}`, e.id)
      }
      const due = data.tasks.filter(t => t.due === today && t.status !== 'done')
      if (due.length && now.getHours() >= 8 && !emReuniao(data, now) && !seen(`kt:rem:day:${today}`))
        if (due.length === 1) notify('1 entrega para hoje', due[0].title, 'day', { task: due[0].id }); else notify(`${due.length} entregas para hoje`, due.slice(0, 4).map(t => `• ${t.title}`).join('\n'), 'day')
    }
    tick(); const i = setInterval(tick, 30000); return () => clearInterval(i)
  }, [data])
}

/*
 * Lembretes da Kai ("me lembra de… às 15h").
 * Com o app aberto: aviso na tela + som + notificação. No app Android: também agenda uma
 * notificação do sistema, que chega mesmo com o app fechado.
 */
type Lembrete = NonNullable<Data['lembretes']>[number]
const nid = (s: string) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h) % 2147483000 }

async function scheduleNative(list: Lembrete[]) {
  try {
    if (!Capacitor.isNativePlatform()) return
    const { LocalNotifications } = await import('@capacitor/local-notifications')
    if ((await LocalNotifications.requestPermissions()).display !== 'granted') return
    const future = list.filter(l => !l.done && !l.lugar && new Date(l.at).getTime() > Date.now() + 5000)
    const pending = (await LocalNotifications.getPending()).notifications.filter(n => !n.extra?.rotina).map(n => n.id)
    const want = future.map(l => nid(l.id)), drop = pending.filter(id => !want.includes(id))
    if (drop.length) await LocalNotifications.cancel({ notifications: drop.map(id => ({ id })) })
    const add = future.filter(l => !pending.includes(nid(l.id)))
    if (add.length) await LocalNotifications.schedule({ notifications: add.map(l => ({ id: nid(l.id), title: '🔔 Kai lembrando', body: l.texto, actionTypeId: 'kai', extra: { lembrete: l.id }, schedule: { at: new Date(l.at), allowWhileIdle: true } })) })
  } catch { /* sem plugin (navegador) */ }
}

export function useKaiReminders(data: Data, fire: (l: Lembrete) => void) {
  useEffect(() => {
    // em reunião (com o não perturbe ligado) os lembretes esperam ela acabar
    const tick = () => { if (emReuniao(data)) return; const now = Date.now(); for (const l of data.lembretes ?? []) if (!l.done && new Date(l.at).getTime() <= now) fire(l) }
    tick(); const i = setInterval(tick, 15000); return () => clearInterval(i)
  }, [data.lembretes, data.events, data.settings.naoPerturbeReuniao, fire]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { scheduleNative(data.lembretes ?? []) }, [data.lembretes])
}

/** Lembretes por lugar: acompanha a posição (só enquanto houver algum pendente) e avisa ao chegar. */
export function useLembretesLugar(data: Data, fire: (l: Lembrete) => void) {
  const pend = (data.lembretes ?? []).filter(l => !l.done && l.lugar), lugares = data.settings.lugares ?? []
  const chave = pend.map(l => l.id).join(',') + '|' + lugares.map(l => l.id + l.raio).join(',')
  useEffect(() => {
    if (!pend.length || !lugares.length || !('geolocation' in navigator)) return
    const id = navigator.geolocation.watchPosition(p => {
      for (const l of lembretesNoLugar(pend, lugares, { lat: p.coords.latitude, lon: p.coords.longitude })) fire(l)
    }, () => { /* sem permissão ou sem GPS: segue sem avisar por lugar */ }, { enableHighAccuracy: false, maximumAge: 60000, timeout: 30000 })
    return () => navigator.geolocation.clearWatch(id)
  }, [chave]) // eslint-disable-line react-hooks/exhaustive-deps
}

/**
 * Rotinas agendadas no app Android: agenda uma notificação do sistema no dia e hora de cada rotina, que chega
 * mesmo com o app fechado. Ao tocar, o app abre e roda a rotina (o agendador pega o horário que passou).
 */
export async function scheduleRoutinesNative(rotinas: Record<string, RotinaAgenda>, nomes: Record<string, string>) {
  try {
    if (!Capacitor.isNativePlatform()) return
    const { LocalNotifications } = await import('@capacitor/local-notifications')
    const ligadas = Object.entries(rotinas).filter(([id, a]) => a.on && nomes[id] && /^\d{1,2}:\d{2}$/.test(a.hora))
    const antigas = (await LocalNotifications.getPending()).notifications.filter(n => n.extra?.rotina)
    if (antigas.length) await LocalNotifications.cancel({ notifications: antigas.map(n => ({ id: n.id })) })
    if (!ligadas.length || (await LocalNotifications.requestPermissions()).display !== 'granted') return
    await LocalNotifications.schedule({ notifications: ligadas.map(([id, a]) => {
      const [hour, minute] = a.hora.split(':').map(Number)
      // no Capacitor, weekday 1 = domingo … 7 = sábado
      return { id: nid('rotina:' + id), title: `⚡ ${nomes[id]}`, body: 'Toque para a Kai rodar agora', extra: { rotina: id },
        schedule: { on: a.dia === -1 ? { hour, minute } : { weekday: a.dia + 1, hour, minute }, allowWhileIdle: true } }
    }) })
  } catch { /* sem plugin (navegador) */ }
}
