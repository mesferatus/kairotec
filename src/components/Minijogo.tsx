import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useStore } from '../lib/store'
import { play } from '../lib/sound'
import { KaiFace } from './Kai'
import { Modal } from './ui'

const TEMPO = 60
type Alvo = { id: number; x: number; y: number; ruim: boolean }

/** Pausa de 1 minuto: pegar as estrelas da Kai e fugir das nuvens de chuva. Abre com o evento kairotec:jogo. */
export function Minijogo() {
  const { data, setSettings } = useStore()
  const [aberto, setAberto] = useState(false)
  const [fase, setFase] = useState<'pronto' | 'jogando' | 'fim'>('pronto')
  const [pts, setPts] = useState(0), [resta, setResta] = useState(TEMPO)
  const [alvos, setAlvos] = useState<Alvo[]>([])
  const seq = useRef(0)
  useEffect(() => { const h = () => { setAberto(true); setFase('pronto') }; addEventListener('kairotec:jogo', h); return () => removeEventListener('kairotec:jogo', h) }, [])
  const novo = (): Alvo => ({ id: ++seq.current, x: 6 + Math.random() * 82, y: 8 + Math.random() * 78, ruim: Math.random() < .22 })
  const comecar = () => { setPts(0); setResta(TEMPO); setAlvos([novo(), novo(), novo()]); setFase('jogando') }
  useEffect(() => {
    if (fase !== 'jogando') return
    const t = setInterval(() => setResta(r => r - 1), 1000)
    const m = setInterval(() => setAlvos(a => [...a.slice(-4), novo()]), 900)
    return () => { clearInterval(t); clearInterval(m) }
  }, [fase])
  useEffect(() => { if (fase === 'jogando' && resta <= 0) { setFase('fim'); play('chime'); if (pts > (data.settings.jogoRecorde ?? 0)) setSettings({ jogoRecorde: pts }) } }, [resta, fase]) // eslint-disable-line react-hooks/exhaustive-deps
  const pegar = (a: Alvo) => { setAlvos(x => x.filter(y => y.id !== a.id).concat(novo())); if (a.ruim) { setPts(p => Math.max(0, p - 3)); navigator.vibrate?.(40) } else { setPts(p => p + 1); play('tap') } }
  const recorde = data.settings.jogoRecorde ?? 0
  return <Modal open={aberto} onClose={() => { setAberto(false); setFase('pronto') }} title="⭐ Pausa: pega as estrelas">
    {fase === 'pronto' && <div className="jogo-ini"><KaiFace size={64} mood="happy" /><p>Um minuto para descansar a cabeça. Toque nas ⭐ e fuja das 🌧️ (tiram 3 pontos).</p>{recorde > 0 && <small className="muted">Seu recorde: {recorde}</small>}<button className="btn primary" onClick={comecar}>Começar</button></div>}
    {fase === 'jogando' && <><div className="row" style={{ justifyContent: 'space-between', fontWeight: 700 }}><span>⭐ {pts}</span><span className="mono">{resta}s</span></div>
      <div className="jogo-area" role="application" aria-label="Área do jogo"><AnimatePresence>{alvos.map(a => <motion.button key={a.id} className="jogo-alvo" style={{ left: `${a.x}%`, top: `${a.y}%` }} initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0, opacity: 0 }} onPointerDown={() => pegar(a)} aria-label={a.ruim ? 'Nuvem de chuva' : 'Estrela'}>{a.ruim ? '🌧️' : '⭐'}</motion.button>)}</AnimatePresence></div></>}
    {fase === 'fim' && <div className="jogo-ini"><KaiFace size={64} mood={pts >= recorde ? 'wow' : 'happy'} /><p><b>{pts} estrelas!</b>{pts >= recorde && pts > 0 ? ' Novo recorde 🎉' : ''}</p><small className="muted">Agora respira fundo e volta com tudo 💪</small><button className="btn" onClick={comecar}>Jogar de novo</button></div>}
  </Modal>
}
