import type { CalEvent, Project } from './types'

/** Tipos de evento, cada um com uma cor (usada quando o evento não tem projeto). */
export const TIPOS_EVENTO = [
  { id: 'reuniao', nome: 'Reunião', ic: '👥', cor: '#5b8def' },
  { id: 'foco', nome: 'Foco', ic: '🎯', cor: '#9b7fd1' },
  { id: 'pessoal', nome: 'Pessoal', ic: '🌿', cor: '#6fbf8e' },
  { id: 'viagem', nome: 'Viagem', ic: '🚗', cor: '#e0a458' },
] as const
export type TipoEvento = typeof TIPOS_EVENTO[number]['id']

/** Adivinha o tipo pelo título quando não foi escolhido. */
export function tipoDoEvento(e: Pick<CalEvent, 'title' | 'tipo' | 'link'>): TipoEvento | undefined {
  if (e.tipo) return e.tipo
  const t = e.title.toLowerCase()
  if (e.link || /\b(reuni|call|alinhamento|daily|1:1|weekly|sync|teams|meet)/.test(t)) return 'reuniao'
  if (/^◆|\bfoco\b|\bbloco\b/.test(t)) return 'foco'
  return undefined
}

export function corDoEvento(e: Pick<CalEvent, 'title' | 'tipo' | 'link' | 'projectId'>, projetos: Project[]): string {
  const p = projetos.find(x => x.id === e.projectId)
  if (p) return p.color
  const tp = tipoDoEvento(e)
  return TIPOS_EVENTO.find(x => x.id === tp)?.cor ?? 'var(--accent)'
}
