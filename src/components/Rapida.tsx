import { useEffect, useRef, useState } from 'react'
import { parseQuick } from '../lib/parse'
import { fmt } from '../lib/date'
import { lerDados, temaDe } from '../lib/lerdados'
import type { Project } from '../lib/types'
import { Ic } from './Ic'

/** Janelinha de tarefa rápida (Ctrl+Alt+T no PC): escreve, Enter, e a tarefa vai para o app sem ele aparecer. */
export function Rapida() {
  const [t, setT] = useState('')
  const ref = useRef<HTMLInputElement>(null)
  const [projetos, setProjetos] = useState<Project[]>([])
  useEffect(() => { document.documentElement.classList.add('rapida-html'); ref.current?.focus(); void lerDados().then(d => { if (d) { temaDe(d); setProjetos(d.projects) } }) }, [])
  const p = t.trim() ? parseQuick(t, projetos) : undefined
  const enviar = () => { if (t.trim()) window.kairotecDesktop?.rapidaCriar?.(t) }
  return <div className="rapida">
    <div className="rapida-l">
      <span className="rapida-k" aria-hidden>✦</span>
      <input ref={ref} value={t} onChange={e => setT(e.target.value)} placeholder="Nova tarefa… (ex.: mandar relatório sexta 10h #otif)" aria-label="Nova tarefa"
        onKeyDown={e => { if (e.key === 'Enter') enviar(); if (e.key === 'Escape') window.kairotecDesktop?.rapidaFechar?.() }} />
    </div>
    <div className="rapida-d">{p?.date ? <span><Ic n="calendar" /> {fmt(p.date)}{p.start ? ` · ${p.start}` : ''}</span> : <span>Enter cria · Esc fecha</span>}{p?.tags?.length ? <span>{p.tags.map(g => '#' + g).join(' ')}</span> : null}{p?.priority === 'alta' ? <span><Ic n="flame" /> alta</span> : null}{p?.projectId ? <span><Ic n="folder" /> {projetos.find(x => x.id === p.projectId)?.name}</span> : null}</div>
  </div>
}
