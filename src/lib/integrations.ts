import type { CalEvent, Data } from './types'
import { fromOutlook, mergeOutlook } from './outlook'
import { parseIcs } from './ics'

export const isDesktop = () => !!window.kairotecDesktop

/** Lê a agenda do Outlook instalado e devolve os dados atualizados. */
export async function syncOutlook(d: Data): Promise<{ data?: Data; count?: number; error?: string }> {
  const r = await window.kairotecDesktop?.outlook()
  if (!r) return { error: 'Disponível no app de desktop (.exe).' }
  if (!r.ok || !r.items) return { error: r.error ?? 'Falha ao ler o Outlook.' }
  const fresh = fromOutlook(r.items)
  return { data: { ...mergeOutlook(d, fresh, 'outlook'), settings: { ...d.settings, lastOutlookSync: new Date().toISOString() } }, count: fresh.length }
}

const hash = (s: string) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36) }

/** Assina um link de calendário (.ics) — Outlook "Publicar calendário", Google, etc. */
export async function syncIcsUrl(d: Data, url: string, source: 'ics' | 'google' = 'ics'): Promise<{ data?: Data; count?: number; error?: string }> {
  const u = url.trim().replace(/^webcal:\/\//i, 'https://')
  if (!/^https:\/\//i.test(u)) return { error: 'O link precisa começar com https:// ou webcal://' }
  let text: string
  try {
    const r = window.kairotecDesktop ? await window.kairotecDesktop.fetch({ url: u }) : await fetch(u).then(async x => ({ ok: x.ok, status: x.status, text: await x.text() }))
    if (!r.ok) return { error: `O link respondeu ${r.status}` }
    text = r.text
  } catch { return { error: 'Não consegui baixar o link (no navegador, alguns links só funcionam no app de desktop).' } }
  const fresh: CalEvent[] = parseIcs(text).map(e => ({ ...e, id: `${source}-${hash(e.title + e.date + e.start)}`, source }))
  return { data: mergeOutlook(d, fresh, source), count: fresh.length }
}
