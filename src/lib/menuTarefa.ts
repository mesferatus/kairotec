import type React from 'react'
/** Menu rápido da tarefa: quem abre (cartões) e quem mostra (MenuTarefa). */
export type AbrirMenu = { id: string; x: number; y: number }
export const EV_MENU_TAREFA = 'kairotec:menu-tarefa'
export const EV_MENU_FECHAR = 'kairotec:menu-tarefa-fechar'
/** Segurar e arrastar no celular: o quadro ouve e mostra o cartão seguindo o dedo. */
export type Arrasto = { id: string; x: number; y: number; fase: 'move' | 'solta' }
export const EV_ARRASTO = 'kairotec:arrasta-tarefa'
const arrasto = (d: Arrasto) => window.dispatchEvent(new CustomEvent<Arrasto>(EV_ARRASTO, { detail: d }))
const abrir = (d: AbrirMenu) => window.dispatchEvent(new CustomEvent<AbrirMenu>(EV_MENU_TAREFA, { detail: d }))

/** Liga o menu rápido num cartão: clique direito no PC, segurar o dedo no celular. */
export function menuTarefa(id: string) {
  let t: ReturnType<typeof setTimeout> | undefined, x0 = 0, y0 = 0, segurando = false, moveu = false, ux = 0, uy = 0
  const parar = () => { if (t) clearTimeout(t); t = undefined }
  return {
    onContextMenu: (e: React.MouseEvent) => { e.preventDefault(); abrir({ id, x: e.clientX, y: e.clientY }) },
    onTouchStart: (e: React.TouchEvent) => { const p = e.touches[0]; x0 = p.clientX; y0 = p.clientY; segurando = moveu = false; parar(); t = setTimeout(() => { segurando = true; navigator.vibrate?.(25); abrir({ id, x: x0, y: y0 }) }, 520) },
    onTouchMove: (e: React.TouchEvent) => {
      const p = e.touches[0]; ux = p.clientX; uy = p.clientY
      if (segurando) {
        // segurou e começou a arrastar: o menu sai e o cartão vai junto com o dedo
        if (!moveu && Math.hypot(ux - x0, uy - y0) < 12) return
        if (!moveu) { moveu = true; window.dispatchEvent(new Event(EV_MENU_FECHAR)) }
        arrasto({ id, x: ux, y: uy, fase: 'move' }); return
      }
      if (Math.abs(ux - x0) > 10 || Math.abs(uy - y0) > 10) parar()
    },
    onTouchEnd: () => { parar(); if (segurando && moveu) arrasto({ id, x: ux, y: uy, fase: 'solta' }); segurando = moveu = false },
  }
}

