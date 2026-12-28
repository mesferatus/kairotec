import type React from 'react'
import type { CalEvent } from './types'
import { useStore } from './store'
import { useEditors } from '../components/editors'
import { abrirMenu, type ItemMenu } from './menuContexto'
import { linkReuniao } from './outlook'
import { addDays, fmt, iso, parse } from './date'

/**
 * Menu de clique direito de um evento (no celular, segurar o dedo), igual em todas as visões do Calendário.
 * `ds` é o dia clicado: num evento que se repete, dá para apagar só aquele dia ou a série toda.
 */
export function useMenuEvento() {
  const { data, upsertEvent, removeEvent, toast } = useStore(); const { editEvent } = useEditors()
  const pularDia = (id: string, ds: string) => {
    const antes = data.events.find(x => x.id === id)?.excecoes
    upsertEvent({ id, excecoes: [...(antes ?? []), ds] })
    toast(`Apagado só em ${fmt(ds)}`, { label: 'Desfazer', run: () => { upsertEvent({ id, excecoes: antes }) } })
  }
  const duplicar = (e: CalEvent, ds: string) => {
    // a cópia é um evento avulso: sem repetição e sem vínculo com o Outlook
    const { id: _i, extId: _x, source: _s, repeat: _r, repeatN: _n, until: _u, excecoes: _e, ...resto } = e; void _i; void _x; void _s; void _r; void _n; void _u; void _e
    upsertEvent({ ...resto, date: iso(addDays(parse(ds), 1)) }); toast('Evento duplicado')
  }
  return (e: CalEvent, ds: string, extras: ItemMenu[] = []) => (x: React.MouseEvent) => abrirMenu(x, e.title, [
    { label: '✏️ Editar', run: () => editEvent(e) },
    ...extras,
    { label: '⧉ Duplicar no dia seguinte', run: () => duplicar(e, ds) },
    ...(linkReuniao(e) ? [{ label: '🎥 Entrar na reunião', run: () => { window.open(linkReuniao(e), '_blank') } }] : []),
    ...(e.repeat ? [
      { label: '🗑 Apagar só este dia', perigo: true, run: () => pularDia(e.id, ds) },
      { label: '🗑 Apagar todos os dias', perigo: true, run: () => removeEvent(e.id) },
    ] : [{ label: '🗑 Apagar', perigo: true, run: () => removeEvent(e.id) }]),
  ])
}
