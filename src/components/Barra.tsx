/*
 * Pedaços da moldura do app que mudam sozinhos (avisos e estado da sincronização). Ficam em componentes
 * próprios para que "salvando…/salvo" e cada aviso não redesenhem a tela inteira.
 */
import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useSyncState, useToasts } from '../lib/store'
import { spring } from './ui'

const local = () => (window.kairotecDesktop ? 'Só neste computador' : 'Só neste navegador')

export function Toasts({ isMob }: { isMob: boolean }) {
  const toasts = useToasts()
  const [hidT, setHidT] = useState<string[]>([])
  const esconder = (id: string) => setHidT(h => [...h.slice(-20), id])
  return <div className="toasts"><AnimatePresence>{toasts.filter(t => !hidT.includes(t.id)).slice(isMob ? -1 : -3).map(t => <motion.div key={t.id} className="toast" layout initial={{ opacity: 0, y: 20, scale: .9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, x: 0, scale: .95 }} transition={spring}
    drag="x" dragSnapToOrigin onDragEnd={(_, i) => { if (Math.abs(i.offset.x) > 70) esconder(t.id) }} onClick={e => { if (!(e.target as HTMLElement).closest('.toast-act')) esconder(t.id) }}>{t.msg}{t.action && <button className="toast-act" onClick={() => t.action!.run()}>{t.action.label}</button>}</motion.div>)}</AnimatePresence></div>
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
