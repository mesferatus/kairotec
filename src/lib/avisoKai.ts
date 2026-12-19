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

export interface AvisoKai { id: string; texto: string; tipo: 'evento' | 'prazo' | 'atraso' | 'brecha' | 'fim' | 'ritmo' | 'maratona' | 'pausa' | 'saida' }

const lista = (xs: string[]) => xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} e ${xs[xs.length - 1]}`

/** Avisos que valem agora e ainda não foram dados (ids em `vistos`). */
export function avisosKai(d: Data, now: Date, vistos: Set<string>): AvisoKai[] {
  const out: AvisoKai[] = []
  const hoje = iso(now), m = now.getHours() * 60 + now.getMinutes()
  for (const e of eventsOn(d.events, hoje)) {
    // com deslocamento: avisa a hora de sair (5 min antes de precisar sair)
    const desl = e.deslocamento ?? 0, ids = `saida:${e.id}:${hoje}`, paraSair = toMin(e.start) - desl - m
    if (desl > 0 && paraSair >= 0 && paraSair <= 5 && !vistos.has(ids)) out.push({ id: ids, tipo: 'saida', texto: `Hora de sair 🚗 ${e.title} começa às ${e.start}${e.location ? ` em ${e.location}` : ''} e você leva uns ${desl} min para chegar.` })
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
  // brecha de 15–45 min antes do próximo compromisso: sugere uma tarefa rápida
  const evs = eventsOn(d.events, hoje).map(e => ({ e, ini: toMin(e.start), fim: toMin(e.end) })).sort((a, b) => a.ini - b.ini)
  const agora = evs.find(x => x.ini <= m && x.fim > m), prox = evs.find(x => x.ini > m)
  if (!agora && prox && prox.ini - m >= 15 && prox.ini - m <= 45 && now.getHours() >= 8 && !vistos.has(`brecha:${prox.e.id}:${hoje}`)) {
    const PR = { alta: 0, media: 1, baixa: 2 } as const
    const rapida = abertas.filter(t => (t.estimate ?? 1) <= 1 && t.status !== 'backlog').sort((a, b) => PR[a.priority] - PR[b.priority] || (a.due ?? '9').localeCompare(b.due ?? '9'))[0]
    if (rapida) out.push({ id: `brecha:${prox.e.id}:${hoje}`, tipo: 'brecha', texto: `Você tem ${prox.ini - m} minutos livres antes de ${prox.e.title}. Dá para adiantar “${rapida.title}” 💪` })
  }
  // maratona: 3+ compromissos colados (intervalo < 15 min) logo à frente
  if (!vistos.has(`maratona:${hoje}`)) {
    const fut = evs.filter(x => x.fim > m)
    let seq = fut.length ? 1 : 0, melhor = seq, iniSeq = fut[0]?.ini ?? 0, iniMelhor = iniSeq
    for (let i = 1; i < fut.length; i++) {
      if (fut[i].ini - fut[i - 1].fim < 15) seq++
      else { seq = 1; iniSeq = fut[i].ini }
      if (seq > melhor) { melhor = seq; iniMelhor = iniSeq }
    }
    if (melhor >= 3 && iniMelhor - m <= 60) out.push({ id: `maratona:${hoje}`, tipo: 'maratona', texto: `Vem aí uma maratona: ${melhor} reuniões seguidas. Pega uma água e vai ao banheiro antes 😅` })
  }
  // pausas: água e alongar às 10h, 14h e 16h (se ligado e se não estiver numa reunião)
  if (d.settings.kaiLembraPausa) {
    const h = now.getHours(), id = `pausa:${hoje}:${h}`
    const FR: Record<number, string> = { 10: 'Hora da água 💧 Bebe um copo e estica as costas.', 14: 'Pausa rápida 🙆 Levanta, alonga o pescoço e os ombros por 1 minuto.', 16: 'Água e olhar longe 👀💧 20 segundos olhando pela janela descansa a vista.' }
    if (FR[h] && now.getMinutes() < 30 && !agora && !vistos.has(id)) out.push({ id, tipo: 'pausa', texto: FR[h] })
  }
  // ritmo: comemora dia produtivo
  const feitasHoje = d.tasks.filter(t => t.doneAt?.slice(0, 10) === hoje).length
  if (feitasHoje >= 5 && !vistos.has(`ritmo:${hoje}`)) out.push({ id: `ritmo:${hoje}`, tipo: 'ritmo', texto: `${feitasHoje} tarefas concluídas hoje! Que dia 🎉 Lembra de fazer uma pausa.` })
  // fim do expediente: resumo do dia e o que vem amanhã
  if (now.getHours() >= 18 && now.getHours() < 22 && !vistos.has(`fim:${hoje}`) && (feitasHoje || abertas.length)) {
    const am = iso(addDays(now, 1)), amT = abertas.filter(t => t.due === am).length, amE = eventsOn(d.events, am).length
    out.push({ id: `fim:${hoje}`, tipo: 'fim', texto: `Fim do dia: você concluiu ${feitasHoje} ${feitasHoje === 1 ? 'tarefa' : 'tarefas'}. Amanhã tem ${amT} ${amT === 1 ? 'entrega' : 'entregas'} e ${amE} ${amE === 1 ? 'compromisso' : 'compromissos'}. Bom descanso 🌙` })
  }
  return out
}
