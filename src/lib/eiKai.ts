import { pedirKai } from './kaiConversa'

/*
 * "Ei, Kai": com o app aberto (e a opção ligada), o microfone fica escutando só a palavra de ativação.
 * Ouviu "ei Kai" → abre a conversa por voz. "Ei Kai, o que tenho hoje?" → já pergunta.
 * Nada é gravado nem enviado: usa o reconhecimento de voz do próprio aparelho/navegador.
 */
const ATIVA = /\b(ei|hey|hei|oi|o|ô|e ai)[,\s]+(kai|cai|kay|cái)\b[,.!\s]*/i

/** Separa o pedido que veio junto com a palavra de ativação (ou null se não ouviu "ei Kai"). */
export function ouviuKai(frase: string): { pedido: string } | null {
  const m = ATIVA.exec(frase.normalize('NFC')); if (!m) return null
  return { pedido: frase.slice(m.index + m[0].length).trim() }
}

type Rec = { lang: string; continuous: boolean; interimResults: boolean; start: () => void; stop: () => void; abort: () => void; onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null }

export function iniciarEiKai(): () => void {
  const W = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec }
  const C = W.SpeechRecognition ?? W.webkitSpeechRecognition
  if (!C) return () => {}
  let ligado = true, rec: Rec | undefined, falhas = 0, timer: number | undefined
  const ocupado = () => document.hidden || !!document.querySelector('.conv-bar') // conversa por voz já usa o microfone
  const comecar = () => {
    if (!ligado) return
    if (ocupado()) { timer = window.setTimeout(comecar, 3000); return }
    rec = new C(); rec.lang = 'pt-BR'; rec.continuous = true; rec.interimResults = false
    rec.onresult = e => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (!e.results[i].isFinal) continue
        const r = ouviuKai(e.results[i][0].transcript); if (!r) continue
        falhas = 0; rec?.abort()
        if (r.pedido.length > 3) pedirKai(r.pedido)
        else { sessionStorage.setItem('kairotec:ouvir', '1'); window.dispatchEvent(new CustomEvent('kairotec:ir', { detail: 'kai-conversa' })); setTimeout(() => window.dispatchEvent(new Event('kairotec:kai-ouvir')), 400) }
        return
      }
    }
    rec.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') ligado = false; else falhas++ }
    rec.onend = () => { rec = undefined; if (ligado) timer = window.setTimeout(comecar, Math.min(30000, 600 * 2 ** Math.min(falhas, 6))) }
    try { rec.start() } catch { timer = window.setTimeout(comecar, 5000) }
  }
  const vis = () => { if (document.hidden) rec?.abort() }
  document.addEventListener('visibilitychange', vis)
  comecar()
  return () => { ligado = false; clearTimeout(timer); rec?.abort(); document.removeEventListener('visibilitychange', vis) }
}
