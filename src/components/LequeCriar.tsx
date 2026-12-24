import { useRef } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useStore } from '../lib/store'
import { useEditors } from './editors'
import { requestNote } from '../lib/nav'
import { fotoParaDataUrl } from '../lib/foto'
import { play } from '../lib/sound'
import { comIcones } from '../lib/comIcones'

/** Celular: o "+" de baixo abre um leque com tarefa, evento, nota e foto. */
export function LequeCriar({ aberto, fechar, irNotas }: { aberto: boolean; fechar: () => void; irNotas: () => void }) {
  const { upsertNote, toast } = useStore()
  const { quick } = useEditors()
  const foto = useRef<HTMLInputElement>(null)
  const ops: [string, string, () => void][] = [
    ['✅', 'Tarefa', () => quick({ kind: 'task' })],
    ['📅', 'Evento', () => quick({ kind: 'event' })],
    ['📝', 'Nota', () => { irNotas(); setTimeout(() => window.dispatchEvent(new Event('kairotec:new-page')), 300) }],
    ['📷', 'Foto', () => foto.current?.click()],
  ]
  const salvarFoto = async (f?: File) => {
    if (!f) return
    const url = await fotoParaDataUrl(f)
    const quando = new Date().toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
    const n = upsertNote({ title: `Foto ${quando}`, icon: '📷', folder: 'Fotos', tags: ['foto'], body: '', doc: [{ type: 'image', props: { url, caption: '', previewWidth: 720 } }, { type: 'paragraph', content: [] }] })
    play('pop'); requestNote(n.id); irNotas(); toast('📷 Foto salva como nota · escreva embaixo o que precisa')
  }
  return <>
    <input ref={foto} type="file" accept="image/*" capture="environment" hidden onChange={e => { void salvarFoto(e.target.files?.[0]); e.target.value = '' }} />
    {createPortal(<AnimatePresence>{aberto && <motion.div className="leque-bg" onClick={fechar} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="leque" role="menu" aria-label="Criar">
        {ops.map(([ic, l, f], i) => <motion.button key={l} role="menuitem" className="leque-b"
          initial={{ opacity: 0, y: 30, scale: .6 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 30, scale: .6 }}
          transition={{ type: 'spring', stiffness: 520, damping: 26, delay: i * .035 }}
          onClick={e => { e.stopPropagation(); fechar(); f() }}><span>{comIcones(ic)}</span>{l}</motion.button>)}
      </div>
    </motion.div>}</AnimatePresence>, document.body)}
  </>
}
