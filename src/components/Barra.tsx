/*
 * Pedaços da moldura do app que mudam sozinhos (avisos e estado da sincronização). Ficam em componentes
 * próprios para que "salvando…/salvo" e cada aviso não redesenhem a tela inteira.
 */
import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useAcoes, useSyncState, useToasts, useStore } from '../lib/store'
import { syncConnected } from '../lib/cloudsync'
import { Icon, spring } from './ui'
import { Ic } from './Ic'
import { comIcones } from '../lib/comIcones'
import { lerAviso, tempoAviso } from '../lib/avisoTela'

const local = () => (window.kairotecDesktop ? 'Só neste computador' : 'Só neste navegador')

/** Avisos na tela: cartões no canto (PC) ou um acima da barra de baixo (celular). */
export function Toasts({ isMob }: { isMob: boolean }) {
  const toasts = useToasts(), { fecharToast } = useAcoes()
  const [parado, setParado] = useState(false)
  const fimEm = useRef(new Map<string, number>())
  // com o mouse ou o foco do teclado em cima o tempo não corre; ao sair, sobram pelo menos 3 s
  useEffect(() => {
    const m = fimEm.current, agora = Date.now()
    for (const id of m.keys()) if (!toasts.some(t => t.id === id)) m.delete(id)
    for (const t of toasts) if (!m.has(t.id)) m.set(t.id, agora + tempoAviso(t.msg, !!t.action))
    if (parado) return () => { for (const [id, fim] of m) m.set(id, Math.max(fim, Date.now() + 3000)) }
    const ts = toasts.map(t => setTimeout(() => fecharToast(t.id), Math.max(0, m.get(t.id)! - agora)))
    return () => ts.forEach(clearTimeout)
  }, [toasts, parado, fecharToast])
  // ao fechar, o cartão some sem avisar que o mouse saiu: solta a pausa aqui
  const fechar = (id: string) => { setParado(false); fecharToast(id) }
  // celular: um aviso por vez, mas o que tem Desfazer não some por causa de um aviso mais novo
  const ult = toasts[toasts.length - 1], desf = toasts.filter(t => t.action?.label === 'Desfazer').pop()
  const visiveis = isMob ? toasts.filter(t => t === ult || t === desf) : toasts.slice(-3)
  return <div className="toasts" role="status" aria-live="polite" aria-atomic="false"
    onPointerOver={e => { if (e.pointerType === 'mouse') setParado(true) }} onPointerLeave={() => setParado(false)}
    onFocus={e => { if (e.target.matches(':focus-visible')) setParado(true) }} onBlur={() => setParado(false)}>
    <AnimatePresence>{visiveis.map(t => {
      const a = lerAviso(t.msg, t.extra)
      return <motion.div key={t.id} className={`toast tom-${a.tom} ${t.extra ? 'com-titulo' : ''}`} layout initial={{ opacity: 0, y: 20, scale: .96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: .96 }} transition={spring}
        drag="x" dragSnapToOrigin onDragEnd={(_, i) => { if (Math.abs(i.offset.x) > 70) fechar(t.id) }} onClick={e => { if (isMob && !(e.target as HTMLElement).closest('button')) fechar(t.id) }}>
        <span className="toast-ic" aria-hidden>{a.icone ? <Ic n={a.icone} /> : a.emoji}</span>
        <div className="toast-c">
          {t.extra && <b>{t.extra.titulo}</b>}
          <p>{a.texto}</p>
          {t.action && <button className="toast-act" onClick={() => { fechar(t.id); t.action!.run() }}>{comIcones(t.action.label)}</button>}
        </div>
        <button className="toast-x" onClick={() => fechar(t.id)} aria-label="Fechar aviso"><Icon n="x" s={15} /></button>
      </motion.div>
    })}</AnimatePresence></div>
}

/** Rodapé do menu lateral: bolinha + "Sincronizado 10:32". */
export function SyncRodape() {
  const sync = useSyncState()
  return <div className="side-foot" title={sync.error}>
    <motion.span className="dot" animate={{ scale: sync.status === 'saving' ? [1, 1.5, 1] : 1 }} transition={{ repeat: sync.status === 'saving' ? Infinity : 0, duration: .8 }}
      style={{ background: sync.status === 'error' ? 'var(--bad)' : sync.cloudName || sync.excelName ? 'var(--ok)' : 'var(--faint)' }} />
    {sync.status === 'error' ? 'Erro ao sincronizar' : sync.cloudName || sync.excelName ? (sync.lastSaved ? `Sincronizado ${sync.lastSaved}` : 'Conectado') : local()}
  </div>
}

/** Linha de estado no balão da Kai do canto. */
export function SyncDica() {
  const sync = useSyncState()
  return <small title={sync.cloudError ?? sync.error ?? ''}><i className="dot" style={{ background: sync.status === 'error' || sync.cloudSync === 'erro' ? 'var(--bad)' : sync.cloudSync === 'ok' || sync.cloudName || sync.excelName ? 'var(--ok)' : 'var(--faint)' }} />{sync.cloudSync === 'erro' ? `Falhou: ${sync.cloudError}` : sync.status === 'error' ? `Erro: ${sync.error ?? 'ao salvar'}` : sync.cloudSync === 'ok' ? `Sincronizado às ${sync.lastCloud}` : sync.cloudName || sync.excelName ? (sync.lastSaved ? `Salvo ${sync.lastSaved}` : 'Conectado') : local()}</small>
}

/** Está com internet? (atualiza quando cai ou volta) */
function useOnline() {
  const [on, setOn] = useState(() => navigator.onLine)
  useEffect(() => { const a = () => setOn(true), b = () => setOn(false); window.addEventListener('online', a); window.addEventListener('offline', b); return () => { window.removeEventListener('online', a); window.removeEventListener('offline', b) } }, [])
  return on
}

/** Selo no topo quando fica sem internet: mostra que nada se perde e que a fila envia sozinha depois. */
export function SeloOffline() {
  const on = useOnline()
  const [voltou, setVoltou] = useState(false), caiu = useRef(false)
  // o que mudou desde o último envio para a nuvem (só conta com a sincronização ligada)
  const { data } = useStore()
  const pend = !on && syncConnected() ? (() => { const u = (() => { try { return localStorage.getItem('kairotec:ultimoEnvio') ?? '' } catch { return '' } })()
    const q = (xs: { editadoEm?: string; updatedAt?: string }[]) => xs.filter(x => (x.editadoEm ?? x.updatedAt ?? '') > u).length
    return q(data.tasks) + q(data.notes) + q(data.events) })() : 0
  useEffect(() => { if (!on) { caiu.current = true; return } if (!caiu.current) return; caiu.current = false; setVoltou(true); const t = setTimeout(() => setVoltou(false), 2500); return () => clearTimeout(t) }, [on])
  return <AnimatePresence>{(!on || voltou) && <motion.div className={`selo-offline ${on ? 'ok' : ''}`} role="status" initial={{ y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -30, opacity: 0 }} transition={spring}>
    {comIcones(on ? '✅ Internet de volta · enviando o que ficou guardado' : `📴 Sem internet · tudo fica salvo aqui${pend ? ` · ${pend} ${pend === 1 ? 'mudança espera' : 'mudanças esperam'} para ir aos outros aparelhos` : ''} e eu envio quando voltar`)}
  </motion.div>}</AnimatePresence>
}
