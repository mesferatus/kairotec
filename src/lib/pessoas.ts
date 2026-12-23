/** Contatos leves: as pessoas aparecem sozinhas a partir das tarefas (responsável, "esperando por") e das reuniões. */
import type { Data, Task } from './types'

export interface Pessoa { nome: string; responsavel: Task[]; esperando: Task[]; reunioes: number; pagina?: string }
const chave = (n: string) => n.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

export function pessoas(d: Data): Pessoa[] {
  const m = new Map<string, Pessoa>()
  const de = (nome: string) => { const k = chave(nome); if (!k) return null; let p = m.get(k); if (!p) { p = { nome: nome.trim(), responsavel: [], esperando: [], reunioes: 0 }; m.set(k, p) } return p }
  for (const t of d.tasks) {
    if (t.status === 'done') continue
    if (t.resp) de(t.resp)?.responsavel.push(t)
    if (t.esperando?.quem) de(t.esperando.quem)?.esperando.push(t)
  }
  for (const n of d.notes) if (!n.trashed && /^1:1 · /.test(n.title)) { const p = de(n.title.slice(6)); if (p) p.pagina = n.id }
  for (const [k, p] of m) p.reunioes = d.events.filter(e => chave(e.title).includes(k)).length
  return [...m.values()].sort((a, b) => (b.esperando.length + b.responsavel.length) - (a.esperando.length + a.responsavel.length) || a.nome.localeCompare(b.nome))
}

export const diasDesde = (iso: string, agora = new Date()) => Math.max(0, Math.floor((agora.getTime() - new Date(iso).getTime()) / 864e5))

/** Texto de cobrança educado para copiar (WhatsApp/Teams/e-mail). */
export function textoCobranca(nome: string, itens: Task[]): string {
  const primeiro = nome.split(' ')[0]
  return `Oi, ${primeiro}! Tudo bem? Passando para saber como estão ${itens.length === 1 ? 'este item' : 'estes itens'}:\n${itens.map(t => `• ${t.title}${t.esperando?.desde ? ` (desde ${new Date(t.esperando.desde).toLocaleDateString('pt-BR')})` : ''}`).join('\n')}\nSe precisar de algo da minha parte, me avisa. Obrigado!`
}
