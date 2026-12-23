// Exportação JSON de um quadro do Trello → linhas no formato da importação de planilha.
interface TrelloJson { name?: string; lists?: { id: string; name: string; closed?: boolean }[]; cards?: { name: string; desc?: string; due?: string | null; dueComplete?: boolean; idList: string; closed?: boolean; labels?: { name?: string; color?: string }[] }[] }

export const ehTrello = (o: unknown): o is TrelloJson => !!o && typeof o === 'object' && Array.isArray((o as TrelloJson).cards) && Array.isArray((o as TrelloJson).lists)

export function trelloParaLinhas(o: TrelloJson): string[][] {
  const listas = new Map((o.lists ?? []).map(l => [l.id, l.name]))
  const linhas = [['Título', 'Prazo', 'Projeto', 'Status', 'Prioridade', 'Observações']]
  for (const c of o.cards ?? []) {
    if (c.closed) continue
    const lista = listas.get(c.idList) ?? ''
    const rotulos = (c.labels ?? []).map(l => l.name || l.color || '').filter(Boolean)
    const prio = rotulos.find(r => /urgente|alta|high|red/i.test(r)) ? 'alta' : ''
    linhas.push([c.name, c.due ? c.due.slice(0, 10) : '', o.name ?? 'Trello', c.dueComplete ? 'Concluído' : lista, prio,
      [c.desc ?? '', rotulos.length ? `Etiquetas: ${rotulos.join(', ')}` : '', lista ? `Lista no Trello: ${lista}` : ''].filter(Boolean).join('\n')])
  }
  return linhas
}
