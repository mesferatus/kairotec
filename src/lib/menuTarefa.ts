import type React from 'react'
/** Menu rápido da tarefa: quem abre (cartões) e quem mostra (MenuTarefa). */
export type AbrirMenu = { id: string; x: number; y: number }
export const EV_MENU_TAREFA = 'kairotec:menu-tarefa'
const abrir = (d: AbrirMenu) => window.dispatchEvent(new CustomEvent<AbrirMenu>(EV_MENU_TAREFA, { detail: d }))

/** Liga o menu rápido num cartão: clique direito no PC, segurar o dedo no celular. */
export function menuTarefa(id: string) {
  let t: ReturnType<typeof setTimeout> | undefined, x0 = 0, y0 = 0
  const parar = () => { if (t) clearTimeout(t); t = undefined }
  return {
    onContextMenu: (e: React.MouseEvent) => { e.preventDefault(); abrir({ id, x: e.clientX, y: e.clientY }) },
    onTouchStart: (e: React.TouchEvent) => { const p = e.touches[0]; x0 = p.clientX; y0 = p.clientY; parar(); t = setTimeout(() => { navigator.vibrate?.(25); abrir({ id, x: x0, y: y0 }) }, 520) },
    onTouchMove: (e: React.TouchEvent) => { const p = e.touches[0]; if (Math.abs(p.clientX - x0) > 10 || Math.abs(p.clientY - y0) > 10) parar() },
    onTouchEnd: parar,
  }
}

