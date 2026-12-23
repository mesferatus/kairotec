import type React from 'react'

/** Menu de clique direito genérico (páginas, eventos…): quem chama passa os itens; MenuContexto mostra. */
export type ItemMenu = { label: string; run: () => void; perigo?: boolean }
export type PedidoMenu = { titulo: string; x: number; y: number; itens: ItemMenu[] }
export const EV_MENU = 'kairotec:menu-contexto'

export function abrirMenu(e: React.MouseEvent, titulo: string, itens: ItemMenu[]) {
  e.preventDefault(); e.stopPropagation()
  window.dispatchEvent(new CustomEvent<PedidoMenu>(EV_MENU, { detail: { titulo, x: e.clientX, y: e.clientY, itens } }))
}
