/*
 * Sons fofinhos do Kairotec, sintetizados na hora (Web Audio) — nenhum arquivo, nada pesado.
 * Liga/desliga em Ajustes → Você. Volume baixinho de propósito.
 */
import { partitura } from './musicas'
export type Name = 'pop' | 'tap' | 'chime' | 'fanfare' | 'boing' | 'whoosh' | 'tick' | 'ding' | 'send' | 'coin' | 'danca' | 'sino-vento' | 'feitico'
let on = true
/** som de concluir tarefa (a loja da Kai troca) */
let somConcluir: Name = 'pop'
export const setSomConcluir = (n?: string) => { somConcluir = (n as Name) || 'pop' }
export const playConcluir = () => play(somConcluir)
let ctx: AudioContext | null = null
export const setSoundOn = (v: boolean) => { on = v }

function ac() {
  if (!ctx) { const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext; if (!C) return null; ctx = new C() }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  return ctx
}
/* cada família de tema tem seu "timbre": o mesmo som num tom diferente */
let tom = 1, onda: OscillatorType | undefined, temaAtual: string | undefined
const TOM: Record<string, [number, OscillatorType?]> = { praia: [1.12], festa: [1.19, 'triangle'], show: [1.26, 'triangle'], espaco: [.84, 'sine'], galaxia: [.84, 'sine'], meianoite: [.89], noite: [.89], magia: [1.33, 'sine'], bruxinha: [1.33, 'sine'], realeza: [.94, 'triangle'], cozinha: [1.06], primavera: [1.12, 'sine'], jardim: [1.12, 'sine'], gotico: [.79, 'triangle'], neon: [1.19, 'square'],
  arcade: [1.26, 'square'], sereia: [1.12, 'sine'], fada: [1.33, 'sine'], anjo: [1.26, 'sine'], unicornio: [1.26, 'sine'], pirata: [.89, 'triangle'], misterio: [.84, 'triangle'], viking: [.79, 'triangle'], ninja: [.89, 'triangle'], gatinho: [1.19], taro: [.94, 'triangle'], cristais: [1.33, 'sine'], eclipse: [.79, 'sine'], oraculo: [.89, 'sine'], fenix: [1.06, 'triangle'], dragao: [.79, 'triangle'], bosque: [1.12, 'sine'], zodiaco: [1.19, 'sine'], kitsune: [1.12, 'triangle'], fantasma: [.84, 'sine'], alquimia: [.94, 'sine'], mariposa: [1.26, 'sine'], colmeia: [1.12, 'triangle'] }
export const setTemaSom = (tema?: string) => { const t = TOM[tema ?? ''] ?? [1]; tom = t[0]; onda = t[1]; temaAtual = tema }
function tone(freq: number, at: number, dur: number, type: OscillatorType = 'sine', vol = .08, slide?: number) {
  const c = ac(); if (!c) return
  freq *= tom; if (slide) slide *= tom; if (onda && type !== 'square') type = onda
  const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain()
  o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur)
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + dur)
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + .05)
}
function noise(at: number, dur: number, vol = .03) {
  const c = ac(); if (!c) return
  const t = c.currentTime + at, len = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0)
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len)
  const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 1800
  s.buffer = buf; g.gain.value = vol; s.connect(f).connect(g).connect(c.destination); s.start(t)
}

/** A música da dancinha, a do tema em uso. Se outra ainda estiver tocando, ela para antes. */
let mesa: GainNode | undefined
function tocarMusica() {
  const c = ac(); if (!c) return
  const agora = c.currentTime
  if (mesa) { const m = mesa; m.gain.setTargetAtTime(0, agora, .03); setTimeout(() => m.disconnect(), 300) }
  const saida = mesa = c.createGain(); saida.connect(c.destination)
  const chiado = c.createBuffer(1, Math.floor(c.sampleRate * .1), c.sampleRate), d = chiado.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  const agudo = c.createBiquadFilter(); agudo.type = 'highpass'; agudo.frequency.value = 1800; agudo.connect(saida)
  let fim = 0
  for (const n of partitura(temaAtual)) {
    const t = agora + .03 + n.t, g = c.createGain(); fim = Math.max(fim, n.t + n.dur)
    g.gain.value = 0 // senão a primeira amostra sai no volume máximo e estala
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(n.vol, t + (n.hz ? .012 : .002)); g.gain.exponentialRampToValueAtTime(.0001, t + n.dur)
    if (n.hz) {
      const o = c.createOscillator(); o.type = n.onda ?? 'sine'; o.frequency.setValueAtTime(n.hz, t); if (n.ate) o.frequency.exponentialRampToValueAtTime(n.ate, t + n.dur)
      o.connect(g).connect(saida); o.start(t); o.stop(t + n.dur + .03)
    } else { const s = c.createBufferSource(); s.buffer = chiado; s.connect(g).connect(agudo); s.start(t); s.stop(t + n.dur) }
  }
  setTimeout(() => { saida.disconnect(); if (mesa === saida) mesa = undefined }, (fim + .5) * 1000)
}

export function play(n: Name) {
  if (!on || typeof window === 'undefined') return
  try {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches && n !== 'tap') { /* respeita quem prefere menos estímulo */ }
    switch (n) {
      case 'pop': tone(660, 0, .09, 'sine', .09, 990); tone(1320, .06, .12, 'triangle', .05); break
      case 'coin': tone(988, 0, .08, 'square', .03); tone(1319, .07, .25, 'square', .03); break
      case 'tap': tone(880, 0, .05, 'sine', .035); break
      case 'send': tone(520, 0, .08, 'sine', .06, 780); break
      case 'chime': [784, 988, 1175, 1568].forEach((f, i) => tone(f, i * .09, .35, 'triangle', .06)); break
      case 'fanfare': [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * .1, .28, 'triangle', .07)); break
      case 'boing': tone(300, 0, .25, 'sine', .08, 620); tone(620, .12, .18, 'sine', .04, 420); break
      case 'whoosh': noise(0, .35, .05); tone(400, 0, .35, 'sine', .03, 900); break
      case 'tick': noise(0, .025, .05); break
      case 'danca': tocarMusica(); break
      case 'sino-vento': [1760, 2093, 1568, 2349, 1976].forEach((f, i) => tone(f, i * .12 + (i % 2) * .03, .7, 'sine', .035)); break
      case 'feitico': [784, 932, 1175, 1397, 1865].forEach((f, i) => tone(f, i * .065, .5, 'sine', .035)); break
      case 'ding': tone(1568, 0, .5, 'sine', .07); tone(2093, .02, .6, 'sine', .03); break
    }
  } catch { /* sem áudio */ }
}

/*
 * Som ambiente para o foco (chuva, café, mar) — ruído sintetizado e filtrado, sem arquivos de áudio.
 * Toca mesmo com os "sons do app" desligados (é você que liga). Devolve a função que para.
 */
export type Ambient = 'chuva' | 'cafe' | 'mar'
export function ambient(kind: Ambient, vol = .5): () => void {
  const c = ac(); if (!c) return () => {}
  const len = c.sampleRate * 4, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0)
  let b0 = 0, b1 = 0, b2 = 0, last = 0
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1
    if (kind === 'mar' || kind === 'cafe') { last = (last + .02 * w) / 1.02; d[i] = last * 3.5 } // ruído marrom (grave)
    else { b0 = .99765 * b0 + w * .099; b1 = .963 * b1 + w * .2965; b2 = .57 * b2 + w * 1.0526; d[i] = (b0 + b1 + b2 + w * .1848) * .2 } // ruído rosa (chuva)
  }
  const src = c.createBufferSource(); src.buffer = buf; src.loop = true
  const f = c.createBiquadFilter(), g = c.createGain(), master = c.createGain()
  f.type = kind === 'chuva' ? 'highpass' : 'lowpass'; f.frequency.value = kind === 'chuva' ? 900 : kind === 'cafe' ? 700 : 500
  g.gain.value = kind === 'chuva' ? .5 : .9
  master.gain.setValueAtTime(0, c.currentTime); master.gain.linearRampToValueAtTime(vol * .35, c.currentTime + 1.5)
  src.connect(f).connect(g).connect(master).connect(c.destination); src.start()
  // mar: ondas (volume sobe e desce devagar)
  let lfo: OscillatorNode | undefined
  if (kind === 'mar') { lfo = c.createOscillator(); const lg = c.createGain(); lfo.frequency.value = .09; lg.gain.value = .45; lfo.connect(lg).connect(g.gain); lfo.start() }
  // detalhes: gotas na chuva, xícaras no café
  const iv = setInterval(() => {
    if (kind === 'chuva' && Math.random() < .5) { const t = c.currentTime, o = c.createOscillator(), gg = c.createGain(); o.frequency.value = 1800 + Math.random() * 2400; gg.gain.setValueAtTime(vol * .012, t); gg.gain.exponentialRampToValueAtTime(.0001, t + .05); o.connect(gg).connect(master); o.start(t); o.stop(t + .06) }
    if (kind === 'cafe' && Math.random() < .12) { const t = c.currentTime + Math.random(); [2600, 3900].forEach((fq, k) => { const o = c.createOscillator(), gg = c.createGain(); o.frequency.value = fq; gg.gain.setValueAtTime(vol * .02 / (k + 1), t); gg.gain.exponentialRampToValueAtTime(.0001, t + .25); o.connect(gg).connect(master); o.start(t); o.stop(t + .3) }) }
  }, 220)
  return () => {
    clearInterval(iv); const t = c.currentTime
    master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(master.gain.value, t); master.gain.linearRampToValueAtTime(0, t + .8)
    setTimeout(() => { try { src.stop(); lfo?.stop() } catch { /* ignore */ } }, 900)
  }
}
