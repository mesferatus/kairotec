/*
 * A Kai avisa sozinha, durante o dia (com o app aberto), falando se a voz estiver ligada:
 *  • 10 min antes de um compromisso;
 *  • às 16h, se ainda tem entrega de hoje aberta (e o que vence amanhã);
 *  • às 11h, se tem coisa atrasada esperando.
 * O resumo da manhã continua sendo o "Bom dia" de sempre (lib/dia.ts).
 */
import type { Data } from './types'
import { addDays, iso, toMin } from './date'
import { eventsOn } from './recur'

export interface AvisoKai { id: string; texto: string; tipo: 'evento' | 'prazo' | 'atraso' }

const lista = (xs: string[]) => xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} e ${xs[xs.length - 1]}`

/** Avisos que valem agora e ainda não foram dados (ids em `vistos`). */
export function avisosKai(d: Data, now: Date, vistos: Set<string>): AvisoKai[] {
  const out: AvisoKai[] = []
  const hoje = iso(now), m = now.getHours() * 60 + now.getMinutes()
  for (const e of eventsOn(d.events, hoje)) {
    const falta = toMin(e.start) - m, id = `ev:${e.id}:${hoje}`
    if (falta >= 0 && falta <= 10 && !vistos.has(id)) out.push({ id, tipo: 'evento', texto: falta <= 1 ? `Tá começando: ${e.title} ⏰` : `Daqui a ${falta} minutos: ${e.title} (${e.start})${e.location ? ` em ${e.location}` : ''} ⏰` })
  }
  const abertas = d.tasks.filter(t => t.status !== 'done')
  if (now.getHours() >= 16 && !vistos.has(`prazo:${hoje}`)) {
    const hojeAb = abertas.filter(t => t.due === hoje).map(t => t.title)
    const amanha = abertas.filter(t => t.due === iso(addDays(now, 1))).map(t => t.title)
    if (hojeAb.length || amanha.length) out.push({ id: `prazo:${hoje}`, tipo: 'prazo', texto: [
      hojeAb.length ? `Ainda ${hojeAb.length === 1 ? 'falta 1 entrega' : `faltam ${hojeAb.length} entregas`} de hoje: ${lista(hojeAb.slice(0, 3))}${hojeAb.length > 3 ? '…' : ''}.` : '',
      amanha.length ? `Amanhã vence${amanha.length > 1 ? 'm' : ''} ${lista(amanha.slice(0, 3))}${amanha.length > 3 ? '…' : ''}.` : '',
    ].filter(Boolean).join(' ') })
  }
  if (now.getHours() >= 11 && !vistos.has(`atraso:${hoje}`)) {
    const atr = abertas.filter(t => t.due && t.due < hoje)
    if (atr.length) out.push({ id: `atraso:${hoje}`, tipo: 'atraso', texto: `${atr.length === 1 ? 'Tem 1 coisa atrasada' : `Tem ${atr.length} coisas atrasadas`}: ${lista(atr.slice(0, 2).map(t => t.title))}${atr.length > 2 ? '…' : ''}. Quer que eu ajude a remarcar?` })
  }
  return out
}
