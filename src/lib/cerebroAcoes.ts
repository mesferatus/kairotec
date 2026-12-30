/*
 * Pedidos de ação para o cérebro grande ("bloqueia duas horas amanhã à tarde pra eu fazer o contrato").
 *
 * O modelo pequeno entende a frase, mas erra ao escolher tipo de ação, tarefa e data. Então o app decide o que dá para decidir
 * (pelos verbos, pelo nome citado e pelo leitor de datas) e entrega um formulário com só as opções possíveis:
 * o modelo completa o que sobra (um bom título, os passos de um checklist). Se não sobrar nada, nem precisa dele.
 */
import type { Action } from './ai'
import type { Data } from './types'
import type { Refs } from './cerebroContexto'
import { palavrasChave, relevancia } from './cerebroContexto'
import { addDays, fmt, iso, pad, parse, plusHour, toMin } from './date'
import { eventsOn } from './recur'
import { freeSlots } from './plano'
import { parseQuick } from './parse'

const plano = (q: string) => q.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
const hm = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`

/** verbo do pedido → o que ela quer */
const PISTAS: [string, RegExp][] = [
  ['subtarefas', /\b(quebr\w+|divid\w+|subtarefas?|checklist|em (passos|etapas|partes))\b/],
  ['concluir', /\b(terminei|finalizei|conclui\w*|conclua|acabei|(marca|marque|deixa) como feit\w+|ja (fiz|mandei|enviei|entreguei|resolvi|revisei|fechei|publiquei|atualizei|montei|falei|liguei))\b/],
  ['apagar', /\b(desmarc\w+|desmarqu\w+|cancel\w+|apag\w+|tir[ae]r?|exclu\w+|remov\w+|delet\w+)\b/],
  ['reservar', /\b(bloque\w+|reserv\w+|(separ[ae]r?|guard[ae]r?)\b.*\b(horas?|min\w*|horario|manha|tarde)|agend[ae]r?|encaix\w+|(marca|marque|marcar) (uma?|reuniao|call|horario))\b/],
  ['lembrete', /\b(me lembr\w+|me avis\w+|lembrete|nao (me )?deix\w+ (eu )?esquecer)\b/],
  ['prioridade', /\b(prioridade|urgente|prioriz\w+)\b/],
  ['andamento', /\b(comecei|(coloc\w+|bot\w+|pass\w+|mud\w+|deix\w+)\b.*\b(em andamento|em revisao|(no|pro|para o) backlog))\b/],
  ['mover', /\b(mud(a|e|ar|ou)|pass(a|e|ar|ou)|jog(a|ue|ar)|adi(a|e|ar|aram|ada|ado)|empurr\w+|remarc\w+|remarqu\w+|antecip\w+|adiant\w+|prorrog\w+|transfer\w+|fic(a|ou) (pra|para|pro))\b|\b(poe|ponha|coloc\w+|bot\w+)\b.*\b(pra|para|as)\s+(as\s+)?\d{1,2}\s*(h|:)/],
  ['nota', /\b(cri\w+|faz|salv\w+|abr\w+|anot\w+)\b.*\b(nota|pagina|caderno)\b/],
  ['criar', /\b(cri[ae]r?|adicion\w+|anot(a|e|ar|ado|ada)|registr\w+|(coloc\w+|bot\w+|inclu\w+) (na|uma?|pra)|nova tarefa)\b/],
]
/** frases que pedem um texto ou uma conversa, não uma ação no app */
const TEXTO = /^(kai,? )?(por favor,? )?((voce )?(pode|consegue) )?(me )?(escrev|reescrev|redig|traduz|corrig|resum|explic|prepar|suger|compar|analis|ajud|d[ae] ideia|faz\w* (um|uma) (texto|resumo|e-?mail|mensagem)|mont\w+ (um|uma) (texto|resumo|e-?mail|mensagem))/
const PERGUNTA = /^(kai,? )?(o ?que|qual|quais|quem|quando|onde|quant[ao]s?|como|por ?que|sera que|tenho|tem|existe|da pra|da para|voce (sabe|acha|consegue|faz))\b/

const NUM: Record<string, number> = { meia: .5, uma: 1, um: 1, duas: 2, dois: 2, tres: 3, quatro: 4 }
/** "duas horas" → 120; "30 minutos" → 30 */
export function duracao(q: string): number | undefined {
  const m = plano(q).match(/\b(\d+|meia|uma?|duas|dois|tres|quatro)\s*(horas?|h|min\w*)( e meia)?\b(?!\s*(da|do) (manha|tarde|noite))/)
  if (!m || (m[2] === 'h' && !/\bpor\s*$/.test(plano(q).slice(0, m.index)))) return
  const n = NUM[m[1]] ?? +m[1]; return Math.min(480, Math.max(15, /^min/.test(m[2]) ? n : n * 60 + (m[3] ? 30 : 0)))
}
/** as horas citadas: "16h", "às 9:30", "4 da tarde" */
export function horasCitadas(q: string): string[] {
  const n = plano(q), out: string[] = []
  for (const m of n.matchAll(/\b(?:(as|pras?|para as|das|ate as)\s+)?(\d{1,2})(?:\s*(h|horas)\s*(\d{2})?|:(\d{2}))?(\s+da (tarde|noite|manha))?\b(?!\s*[/%\d])/g)) {
    if (!m[1] && !m[3] && !m[5] && !m[6]) continue
    if (m[3] === 'horas' && !m[1] && !m[6]) continue // "2 horas" é duração
    let h = +m[2]; if (/tarde|noite/.test(m[7] ?? '') && h < 12) h += 12
    if (h < 24) out.push(`${pad(h)}:${m[4] ?? m[5] ?? '00'}`)
  }
  return [...new Set(out)]
}

export interface PedidoAcao { /** ação completa, sem precisar do modelo */ pronta?: Action[]; /** o que o modelo ainda tem de preencher */ esquema?: object }

/** O pedido é para agir? Devolve a ação pronta ou o formulário para o modelo completar; null = conversa normal. */
export function prepararAcao(d: Data, pergunta: string, refs: Refs, now = new Date()): PedidoAcao | null {
  const n = plano(pergunta); if (TEXTO.test(n) || PERGUNTA.test(n)) return null
  const quer = PISTAS.filter(([, r]) => r.test(n)).map(([k]) => k); if (!quer.length) return null
  const tem = (k: string) => quer.includes(k)
  const qs = palavrasChave(pergunta), hoje = iso(now)
  const lido = parseQuick(pergunta.replace(/[?.,;!]/g, ' '), d.projects, now), dito = lido.date
  const nota = (t: string) => { const ws = palavrasChave(t); return relevancia(qs, t) / Math.max(1, Math.sqrt(ws.length)) }
  const escolher = (l: string, titulo: (id: string) => string | undefined) => {
    const xs = Object.keys(refs).filter(k => k[0] === l).map(k => ({ k, s: nota(titulo(refs[k]) ?? '') })).filter(x => x.s > 0).sort((a, b) => b.s - a.s)
    return xs.filter(x => x.s >= xs[0].s * .85)
  }
  const T = escolher('T', id => { const t = d.tasks.find(x => x.id === id); return t && t.title }), E = escolher('E', id => d.events.find(x => x.id === id)?.title)
  const falaEvento = /\b(reuniao|call|evento|compromisso|daily|alinhamento|visita|apresentacao com|encontro)\b/.test(n), falaTarefa = /\b(tarefa|entrega|prazo)\b/.test(n)
  const horas = horasCitadas(pergunta), dur = duracao(pergunta)
  // a tarefa ou a reunião de que ela fala: a que mais bate com o nome
  const ganhaEvento = E.length > 0 && !falaTarefa && (falaEvento || !T.length || E[0].s > T[0].s)

  const s = { type: 'string' }, data = dito ? { const: dito } : { type: 'string', format: 'date' }
  const form = (tipo: string, properties: object) => ({ type: 'object', properties: { tipo: { const: tipo }, ...properties }, required: ['tipo', ...Object.keys(properties)], additionalProperties: false })
  const id = (xs: { k: string }[]) => xs.length === 1 ? { const: xs[0].k } : { enum: xs.map(x => x.k) }
  const formas: object[] = []
  if (tem('subtarefas') && T.length) formas.push(form('subtarefas', { id: id(T), itens: { type: 'array', minItems: 3, maxItems: 7, items: { type: 'string', minLength: 6, maxLength: 80 } } }))
  else if (tem('concluir') && T.length) formas.push(form('concluir', { id: id(T) }))
  else if (tem('apagar') && (E.length || T.length)) {
    if (ganhaEvento) formas.push(form('apagar_evento', { id: id(E), ...(E.length === 1 ? { data: { const: proxima(d, refs[E[0].k], dito ?? hoje) } } : {}) }))
    else if (T.length) formas.push(form('apagar_tarefa', { id: id(T) }))
  } else if (tem('reservar')) {
    const dia = dito ?? hoje, min = dur ?? 60, vagas: { inicio: string; fim: string }[] = []
    if (horas.length) vagas.push({ inicio: horas[0], fim: horas[1] && !dur && toMin(horas[1]) > toMin(horas[0]) ? horas[1] : dur ? hm(Math.min(1439, toMin(horas[0]) + dur)) : plusHour(horas[0]) })
    else {
      const [de, ate] = /\btarde\b/.test(n) ? [780, 1080] : /\bmanha\b(?<!amanha)/.test(n) ? [540, 720] : [0, 1440]
      for (const [a, b] of freeSlots(d, dia, dia === hoje ? Math.ceil((now.getHours() * 60 + now.getMinutes()) / 15) * 15 : 0)) { const i = Math.max(a, de); if (Math.min(b, ate) - i >= min) vagas.push({ inicio: hm(i), fim: hm(i + min) }) }
    }
    if (vagas.length) formas.push(form('criar_evento', { titulo: { type: 'string', minLength: 4, maxLength: 70 }, data: { const: dia }, inicio: { const: vagas[0].inicio }, fim: { const: vagas[0].fim } }))
  } else if (tem('lembrete')) formas.push(form('lembrete', { texto: { type: 'string', minLength: 4, maxLength: 100 }, at: horas.length ? { const: `${dito ?? hoje}T${horas[0]}` } : dito ? { const: `${dito}T09:00` } : { type: 'string', format: 'date-time' } }))
  else if (tem('prioridade') && T.length) formas.push(form('mudar_tarefa', { id: id(T), prioridade: { const: /\bbaixa\b/.test(n) ? 'baixa' : /\bmedia\b/.test(n) ? 'media' : 'alta' } }))
  else if (tem('andamento') && T.length) formas.push(form('mudar_tarefa', { id: id(T), status: { const: /backlog/.test(n) ? 'backlog' : /revisao/.test(n) ? 'review' : 'doing' } }))
  else if (tem('mover') && (E.length || T.length) && (dito || horas.length)) {
    if (ganhaEvento || (horas.length && !dito && E.length)) { const base = E.length === 1 ? proxima(d, refs[E[0].k], hoje) : undefined, ev = d.events.find(x => x.id === refs[E[0].k])
      formas.push(form('mover_evento', { id: id(E), data: dito ? data : base ? { const: base } : data, inicio: horas.length ? { const: horas[horas.length - 1] } : { const: ev!.start } })) }
    else if (T.length && dito) formas.push(form('mover_prazo', { id: id(T), prazo: data }))
  } else if (tem('nota')) formas.push(form('criar_nota', { titulo: { type: 'string', minLength: 3, maxLength: 70 }, conteudo: s }))
  else if (tem('criar')) formas.push(form('criar_tarefa', { titulo: { type: 'string', minLength: 4, maxLength: 80 }, prazo: { const: dito ?? '' }, prioridade: { const: lido.priority ?? (/\burgente\b/.test(n) ? 'alta' : 'media') }, ...(lido.estimate ? { horas: { const: lido.estimate } } : {}) }))
  if (!formas.length) return null

  const props = (formas[0] as { properties: Record<string, { const?: unknown }> }).properties
  if (Object.values(props).every(p => 'const' in p)) return { pronta: [Object.fromEntries(Object.entries(props).map(([k, p]) => [k, p.const])) as unknown as Action] }
  return { esquema: { type: 'object', properties: { acoes: { type: 'array', minItems: 1, maxItems: 1, items: formas[0] } }, required: ['acoes'], additionalProperties: false } }
}
/** o próximo dia em que este evento acontece, a partir de `de` */
function proxima(d: Data, eventoId: string, de: string): string {
  const e = d.events.find(x => x.id === eventoId)!
  for (let i = 0; i < 60; i++) { const ds = iso(addDays(parse(de), i)); if (eventsOn([e], ds).length) return ds }
  return e.date
}

/** instrução curta que vai junto do pedido quando há formulário */
export const PEDE_FORMULARIO = `

(Preencha o formulário em JSON com o que ela pediu. "titulo" e "texto": curtos, começando com verbo, sobre o assunto do pedido, sem dia nem hora. "itens": passos concretos e diferentes para fazer essa tarefa, na ordem. Não invente nomes.)`

/** O que a Kai diz ao mostrar as ações para aprovar. */
export function fraseAcoes(d: Data, xs: Action[]): string {
  const hoje = iso(new Date()), quando = (ds?: string) => !ds ? '' : ds === hoje ? 'hoje' : ds === iso(addDays(parse(hoje), 1)) ? 'amanhã' : `${['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'][parse(ds).getDay()]}, ${fmt(ds)}`
  const t = (id: string) => d.tasks.find(x => x.id === id)?.title ?? 'a tarefa', e = (id: string) => d.events.find(x => x.id === id)?.title ?? 'o compromisso'
  const a = xs[0]; if (!a) return ''
  if (xs.length > 1) return `Preparei ${xs.length} itens. Confira e desmarque o que não quiser:`
  switch (a.tipo) {
    case 'criar_evento': return `Reservo **${a.titulo}** ${quando(a.data)}, das ${a.inicio} às ${a.fim}?`
    case 'criar_tarefa': return `Anoto **${a.titulo}**${a.prazo ? ` para ${quando(a.prazo)}` : ''}?`
    case 'mover_prazo': return `Passo **${t(a.id)}** para ${quando(a.prazo)}?`
    case 'mover_evento': return `Passo **${e(a.id)}** para ${quando(a.data)}, às ${a.inicio}?`
    case 'apagar_evento': return `Tiro **${e(a.id)}**${a.data ? ` de ${quando(a.data)}` : ''} da agenda?`
    case 'apagar_tarefa': return `Apago **${t(a.id)}**? Ela fica 30 dias na lixeira.`
    case 'concluir': return `Boa! Marco **${t(a.id)}** como concluída?`
    case 'subtarefas': return `Dividi **${t(a.id)}** em ${a.itens.length} passos. Coloco no checklist?`
    case 'mudar_tarefa': return `Mudo **${t(a.id)}**${a.prioridade ? ` para prioridade ${a.prioridade === 'media' ? 'média' : a.prioridade}` : a.status ? ` para ${{ backlog: 'o backlog', todo: 'a fazer', doing: 'em andamento', review: 'revisão' }[a.status]}` : ''}?`
    case 'lembrete': { const x = new Date(a.at); return `Te lembro de **${a.texto}** ${quando(iso(x))}, às ${hm(x.getHours() * 60 + x.getMinutes())}?` }
    case 'criar_nota': return `Preparei a página **${a.titulo}**. Salvo no caderno?`
    default: return 'Preparei isto. Posso fazer?'
  }
}
