import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Ic } from './Ic'

/**
 * Botão "⋯": guarda num menu só as ações menos usadas de uma tela.
 * Fecha ao tocar fora, no Esc e depois de escolher um botão ou uma opção de lista.
 */
export function MenuMais({ children, rotulo = 'Mais opções', texto, ativo }: { children: ReactNode; rotulo?: string; texto?: ReactNode; ativo?: boolean }) {
  const [pos, setPos] = useState<{ top: number; left: number; max: number } | null>(null)
  const b = useRef<HTMLButtonElement>(null), menu = useRef<HTMLDivElement>(null)
  const fechar = () => setPos(null)
  const abrir = () => {
    if (pos) return fechar()
    const r = b.current!.getBoundingClientRect(), larg = 264
    // sem espaço embaixo (cartões do fim da tela), abre para cima da borda
    const top = Math.min(r.bottom + 6, innerHeight - 240)
    setPos({ top, left: Math.max(8, Math.min(r.right - larg, innerWidth - larg - 8)), max: innerHeight - top - 12 })
  }
  useEffect(() => {
    if (!pos) return
    menu.current?.querySelector<HTMLElement>('button, select, input')?.focus()
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') { fechar(); b.current?.focus() } }
    addEventListener('keydown', h); addEventListener('resize', fechar)
    return () => { removeEventListener('keydown', h); removeEventListener('resize', fechar) }
  }, [pos])
  return <>
    <button ref={b} className={texto ? 'btn sm ghost' : `btn icon mais-b ${ativo ? 'on' : ''}`} aria-label={texto ? undefined : rotulo} title={rotulo} aria-haspopup="dialog" aria-expanded={!!pos} onClick={abrir}>{texto ?? <Ic n="ellipsis" />}</button>
    {pos && createPortal(<div className="mais-bg" onClick={fechar}>
      <div ref={menu} className="mais-m" role="dialog" aria-label={rotulo} style={{ top: pos.top, left: pos.left, maxHeight: pos.max }}
        onClick={e => { e.stopPropagation(); if ((e.target as HTMLElement).closest('button')) fechar() }} onChange={fechar}>{children}</div>
    </div>, document.body)}
  </>
}
