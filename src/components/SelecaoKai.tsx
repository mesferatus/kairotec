import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useStore } from '../lib/store'
import { pedirKai } from '../lib/kaiConversa'
import { llmMode } from '../lib/llm'
import { parseQuick } from '../lib/parse'
import { play } from '../lib/sound'
import { kaiDo } from './Kai'
import { Ic } from './Ic'

/**
 * Selecione um texto em qualquer tela (notas, tarefas, conversa…) e aparece um balãozinho da Kai:
 * resumir, virar tarefa(s), melhorar o texto ou perguntar sobre ele.
 */
export function SelecaoKai() {
  const { data, upsertTask, toast } = useStore()
  const [sel, setSel] = useState<{ t: string; x: number; y: number }>()
  const timer = useRef<ReturnType<typeof setTimeout>>()
  useEffect(() => {
    const ver = () => {
      clearTimeout(timer.current)
      timer.current = setTimeout(() => {
        const s = window.getSelection(), t = s?.toString().trim() ?? ''
        if (!s || s.isCollapsed || t.length < 4 || t.length > 6000) return setSel(undefined)
        const no = s.anchorNode instanceof Element ? s.anchorNode : s.anchorNode?.parentElement
        if (!no || no.closest('input, textarea, .ai-input, .sel-kai, .kai-buddy, [data-sem-kai]')) return setSel(undefined)
        const r = s.getRangeAt(0).getBoundingClientRect(); if (!r.width && !r.height) return setSel(undefined)
        setSel({ t, x: Math.min(innerWidth - 150, Math.max(150, r.left + r.width / 2)), y: Math.min(innerHeight - 60, r.bottom + 10) })
      }, 280)
    }
    const fechar = (e: Event) => { if (!(e.target as Element)?.closest?.('.sel-kai')) ver() }
    const rolou = () => setSel(undefined)
    document.addEventListener('selectionchange', ver); document.addEventListener('pointerdown', fechar); window.addEventListener('scroll', rolou, true)
    return () => { document.removeEventListener('selectionchange', ver); document.removeEventListener('pointerdown', fechar); window.removeEventListener('scroll', rolou, true) }
  }, [])
  const feito = () => { setSel(undefined); window.getSelection()?.removeAllRanges() }
  const virarTarefa = (t: string) => {
    const linhas = t.split(/\n+/).map(l => l.trim()).filter(Boolean)
    if (linhas.length > 1) { pedirKai(`ata:\n${t}`); return feito() }
    const p = parseQuick(t.slice(0, 200), data.projects)
    upsertTask({ title: (p.title || t).slice(0, 140), due: p.date, start: p.date, priority: p.priority ?? 'media', projectId: p.projectId, status: 'todo', tags: p.tags })
    play('pop'); kaiDo('cheer'); toast(`✅ Virou tarefa: ${(p.title || t).slice(0, 60)}${p.date ? ` · ${p.date.slice(8, 10)}/${p.date.slice(5, 7)}` : ''}`)
    feito()
  }
  const cerebro = llmMode() !== 'off'
  return <AnimatePresence>{sel && <motion.div className="sel-kai" role="toolbar" aria-label="Kai com o texto selecionado" style={{ left: sel.x, top: sel.y }}
    initial={{ opacity: 0, y: -6, scale: .9, x: '-50%' }} animate={{ opacity: 1, y: 0, scale: 1, x: '-50%' }} exit={{ opacity: 0, scale: .9, x: '-50%' }} transition={{ type: 'spring', stiffness: 420, damping: 28 }}
    onPointerDown={e => e.preventDefault()}>
    <span className="sel-kai-oi"><Ic n="sparkles" /> Kai</span>
    <button onClick={() => { pedirKai(`Resume:\n\n${sel.t}`); feito() }}>Resumir</button>
    <button onClick={() => virarTarefa(sel.t)}>{sel.t.includes('\n') ? 'Virar tarefas' : 'Virar tarefa'}</button>
    <button onClick={() => { if (!cerebro) { toast('✍️ Para melhorar textos, ligue o cérebro em Kai → Configurar'); return } pedirKai(`Melhore este texto (mais claro e profissional), mantendo o sentido:\n\n${sel.t}`); feito() }}>Melhorar</button>
    <button onClick={() => { pedirKai(`Sobre este trecho: “${sel.t.slice(0, 1500)}”\n\nO que você me diz?`); feito() }}>Perguntar</button>
  </motion.div>}</AnimatePresence>
}
