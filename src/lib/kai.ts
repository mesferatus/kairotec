/*
 * Kai — a assistente do Kairotec feita de REGRAS (IA simbólica / sistema especialista).
 *
 * Como funciona:
 *  1. Normaliza a frase (minúsculas, sem acento).
 *  2. Confere primeiro as frases que VOCÊ ensinou (memória da Kai).
 *  3. Senão, testa cada "intenção" (SE a frase tem estas palavras ENTÃO é esta intenção) e fica com a de maior pontuação.
 *  4. Extrai os detalhes (data, hora, projeto, prioridade, qual tarefa) com o mesmo leitor da criação rápida.
 *  5. Responde e, quando for mudar algo, propõe ações que você aprova.
 *  Se nenhuma regra servir, ela pergunta o que você quis dizer — e aprende para a próxima vez.
 */
import { diarioComoNotas } from './diario'
import { lugarNoTexto, LONGE } from './lugar'
import { buscarAjuda } from './ajuda'
import type { Data, Task } from './types'
import type { Action } from './ai'
import { parseQuick } from './parse'
import { TEMAS_ROUPA } from './temasRoupa'
import { metrics } from './metrics'
import { eventsOn } from './recur'
import { addDays, fmt, iso, startOfWeek, WD } from './date'
import { accuracy, accuracyAosPoucos, predict, train, type Model } from './kaiml'
import { lateForecast, predictHours, splitCompound, usualTime } from './kaiplus'
import { freeSlots, planText, planWeek, projectRisk, weeklyReport } from './plano'
import { mapaFoco } from './insights'
import { brl, goalProgress, parseGasto, weeklyReview, monthSpend } from './life'

export type Taught = { frase: string; intent: string; peso?: number }
import { formulaExcel, perguntaNumeros, planejarDia, resumoFalado } from './kaiMais'

export interface KaiReply {
  texto: string
  acoes: Action[]
  intent?: string
  naoEntendi?: boolean
  sugestoes?: { id: string; label: string }[]
  tema?: string
  recibo?: boolean
  reuniao?: string
  foco?: boolean
  /** gráfico pequeno junto da resposta */
  grafico?: import('./kaiMais').Grafico
  /** fala em voz alta mesmo com a voz desligada */
  falar?: boolean
  /** abre o minijogo de pausa */
  jogo?: boolean
  /** abre a central de ajuda já buscando isto */
  ajuda?: string
  confianca?: number
  ml?: boolean
}

export const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^\w\s#!~:/-]/g, ' ').replace(/\s+/g, ' ').trim()
const STOP = new Set(('a o as os de da do das dos e em no na nos nas um uma uns umas pra para por com que me meu minha meus minhas eu voce kai favor pfv ai la isso esse essa este esta ' +
  'bora vamos ver mostra mostre mostrar quais qual quero queria tem tenho tô to estou sao e ser foi vai faz faça fazer pode poderia consegue da dar algum alguma agora ja so tudo todos todas').split(' '))
const words = (s: string) => norm(s).split(' ').filter(w => w && !STOP.has(w))
/** Semelhança entre duas frases (0 a 1), contando palavras em comum. */
function similar(a: string, b: string) {
  const A = new Set(words(a)), B = new Set(words(b)); if (!A.size || !B.size) return 0
  let inter = 0; A.forEach(w => { if (B.has(w)) inter++ })
  return inter / (A.size + B.size - inter)
}

const today = (now: Date) => iso(now)
const open = (d: Data) => d.tasks.filter(t => t.status !== 'done')
const P = (d: Data, id?: string) => d.projects.find(p => p.id === id)?.name
const list = (xs: string[], vazio: string) => xs.length ? xs.map(x => `• ${x}`).join('\n') : vazio
const plural = (n: number, s: string, p: string) => `${n} ${n === 1 ? s : p}`
const PRIO = { alta: 0, media: 1, baixa: 2 } as const

/** Acha a tarefa que a frase cita, pelas palavras em comum com o título. */
function findTaskByText(d: Data, text: string, onlyOpen = true): Task | undefined {
  const q = new Set(words(text).filter(w => w.length > 2)); if (!q.size) return
  let best: Task | undefined, score = 0
  for (const t of onlyOpen ? open(d) : d.tasks) {
    const tw = words(t.title); const hit = tw.filter(w => q.has(w) || [...q].some(x => x.length > 4 && w.startsWith(x.slice(0, 5)))).length
    const s = hit / Math.max(tw.length, 1) + hit
    if (hit && s > score) { score = s; best = t }
  }
  return best
}

const minutos = (h: string) => { const [a, b] = h.split(':').map(Number); return a * 60 + (b || 0) }
const hhmm = (m: number) => `${String(Math.min(23, Math.floor(m / 60))).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
/** Acha a reunião que a frase cita nos próximos 14 dias (pelo nome, pelo dia ou "aquela" = a próxima). */
function acharEvento(d: Data, text: string, now: Date, aceitaProxima: boolean): { ev: Data['events'][number]; data: string } | undefined {
  const q = new Set(words(text).filter(w => w.length > 2 && !/^(reuni\w*|evento|call|compromisso|agenda|aquela|aquele|essa|esse|tira|cancela|apaga|deleta|remove|exclui|desmarca|muda|passa|para|pra|hoje|amanha)$/.test(w)))
  const dia = parseQuick(clean(text), d.projects, now).date
  const lista: { ev: Data['events'][number]; data: string; s: number }[] = []
  for (let i = 0; i < 14; i++) { const ds = iso(addDays(now, i)); if (dia && ds !== dia) continue
    for (const ev of eventsOn(d.events, ds)) { if (i === 0 && ev.end < now.toTimeString().slice(0, 5)) continue
      const hit = words(ev.title).filter(w => q.has(w) || [...q].some(x => x.length > 4 && w.startsWith(x.slice(0, 5)))).length
      lista.push({ ev, data: ds, s: hit * 10 - i + (/reuni/.test(norm(text)) && /reuni/.test(norm(ev.title)) ? 5 : 0) }) } }
  lista.sort((a, b) => b.s - a.s)
  const melhor = lista[0]; if (!melhor) return
  if (melhor.s >= 10 - 14 && words(melhor.ev.title).some(w => q.has(w) || [...q].some(x => x.length > 4 && w.startsWith(x.slice(0, 5))))) return melhor
  if (aceitaProxima && (!q.size || dia)) { const r = /reuni/.test(norm(text)) ? lista.filter(x => /reuni/.test(norm(x.ev.title))) : []; return (r.length ? r : lista).sort((a, b) => a.data.localeCompare(b.data) || a.ev.start.localeCompare(b.ev.start))[0] }
}

const dayText = (d: Data, ds: string, now: Date) => {
  const evs = eventsOn(d.events, ds).sort((a, b) => a.start.localeCompare(b.start))
  const due = open(d).filter(t => t.due === ds)
  const nome = ds === today(now) ? 'Hoje' : ds === iso(addDays(now, 1)) ? 'Amanhã' : `${WD[new Date(ds + 'T12:00').getDay()]}, ${fmt(ds)}`
  if (!evs.length && !due.length) return `${nome} está livre 🌿 Bom momento para foco.`
  return `${nome} você tem:\n${list([...evs.map(e => `${e.start} ${e.title}`), ...due.map(t => `entrega: ${t.title}${P(d, t.projectId) ? ` (${P(d, t.projectId)})` : ''}`)], '')}`
}

const priorities = (d: Data, now: Date) => [...open(d)].sort((a, b) => {
  const la = a.due && a.due < today(now) ? 0 : 1, lb = b.due && b.due < today(now) ? 0 : 1
  return la - lb || PRIO[a.priority] - PRIO[b.priority] || (a.due ?? '9').localeCompare(b.due ?? '9')
})

const clean = (s: string) => s.replace(/[?.,;]/g, ' ')
/** "me lembra de X às 15h / amanhã 9h / em 30 min / daqui 2 horas" → texto + horário. */
export function reminderFrom(d: Data, text: string, now = new Date()) {
  text = text.replace(/[,;.]?\s*(e\s+)?n[aã]o\s+(me\s+)?deix\w*\s+(eu\s+)?esquecer(\s+(de|que))?/i, ' ').replace(/^\s*(eu\s+)?(preciso|tenho que|tenho de)\s+/i, '').trim()
  let t = text.replace(/^\s*(kai,?\s*)?(me\s+lembr\w*|lembre-me|me\s+avis\w*|me\s+notific\w*|lembrete:?|cria(r)?\s+(um\s+)?lembrete)\s*(de|para|pra|que|:)?\s*/i, '')
  let at: Date | undefined
  const rel = t.match(/\b(?:em|daqui(?: a)?)\s+(\d+|uma?|meia)\s*(min\w*|h\w*|hora\w*)\b/i)
  if (rel) {
    const k = rel[1] === 'meia' ? .5 : /^uma?$/i.test(rel[1]) ? 1 : +rel[1]
    at = new Date(now.getTime() + (/^min/i.test(rel[2]) ? k : k * 60) * 60000); t = t.replace(rel[0], ' ')
  } else if (/\bdaqui a pouco\b/i.test(t)) { at = new Date(now.getTime() + 15 * 60000); t = t.replace(/\bdaqui a pouco\b/i, ' ') }
  else {
    const p = parseQuick(clean(t), d.projects, now)
    if (p.date || p.start) {
      const [h, m] = (p.start ?? '09:00').split(':').map(Number), x = new Date((p.date ?? iso(now)) + 'T00:00'); x.setHours(h, m, 0, 0)
      if (x <= now && !p.date) x.setDate(x.getDate() + 1)
      at = x; t = p.title
    }
  }
  if (!at) at = new Date(now.getTime() + 60 * 60000)
  const texto = t.replace(/\s+(às|as|a)\s*$/i, '').replace(/\s+/g, ' ').trim().replace(/^(de|para|pra|que)\s+/i, '')
  const hm = at.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }), ds = iso(at)
  const quando = ds === iso(now) ? `hoje às ${hm}` : ds === iso(addDays(now, 1)) ? `amanhã às ${hm}` : `${WD[at.getDay()].toLowerCase()}, ${fmt(ds)} às ${hm}`
  return { texto: texto.charAt(0).toUpperCase() + texto.slice(1), at: at.toISOString(), quando }
}
const nextWorkday = (x: Date) => { let y = addDays(x, 1); while (y.getDay() === 0 || y.getDay() === 6) y = addDays(y, 1); return y }

type Ctx = { d: Data; text: string; n: string; now: Date }
type Intent = { id: string; label: string; exemplo: string; regras: RegExp[]; peso?: number; run: (c: Ctx) => KaiReply }

const CREATE = /^(cria|crie|criar|adiciona|adicione|adicionar|anota|anote|anotar|lembra|lembre|lembrar|me lembra|marca|marque|agenda|agende|nova|novo|coloca|coloque|bota|preciso)\b/

export const INTENTS: Intent[] = [
  { id: 'ajuda', label: 'O que você sabe fazer?', exemplo: 'o que você faz?', regras: [/\b(ajuda|help|o que (voce )?(sabe|faz|consegue)|comandos|como (te )?uso)\b/],
    run: () => ({ acoes: [], texto: `Eu sou a Kai 🌙 Entendo frases como:\n${INTENTS.filter(i => i.id !== 'ajuda' && i.id !== 'oi' && i.id !== 'valeu').map(i => `• “${i.exemplo}”`).join('\n')}\n\nSe eu não entender algo, você me ensina o que quis dizer e eu lembro da próxima vez.` }) },
  { id: 'oi', label: 'Cumprimentar', exemplo: 'oi', regras: [/^(oi|ola|bom dia|boa tarde|boa noite|e ai|hey|opa)\b/],
    run: ({ d, now }) => { const m = metrics(d); return { acoes: [], texto: `Oi${d.settings.userName ? `, ${d.settings.userName.split(' ')[0]}` : ''}! 💛 ${dayText(d, today(now), now)}${m.overdue ? `\n\n⚠ ${plural(m.overdue, 'entrega atrasada', 'entregas atrasadas')}.` : ''}` } } },
  { id: 'valeu', label: 'Agradecer', exemplo: 'obrigada', regras: [/\b(obrigad|valeu|brigad|thanks|amei|perfeito)\w*/],
    run: () => ({ acoes: [], texto: 'De nada! ✨ Tô aqui se precisar.' }) },

  { id: 'criar', label: 'Criar tarefa, evento ou nota', exemplo: 'cria tarefa revisar OTIF sexta !alta', peso: 2, regras: [CREATE],
    run: ({ d, text, now }) => {
      const n = norm(text)
      // "cria três tarefas: comprar etiquetas, ligar pro seguro amanhã e revisar a rota sexta" → uma tarefa para cada item
      const varias = text.match(/\btarefas?\b[^:]{0,40}:\s*([\s\S]+)$/i)?.[1]
      const itens = varias && /[,;\n]/.test(varias) ? varias.split(/\s*[,;\n]\s*(?:e\s+)?|\s+e\s+(?=[\p{L}]+(?:ar|er|ir)\b)/iu).map(x => x.replace(/^[-•*\d.)\s]+/, '').trim()).filter(x => x.length > 2) : []
      if (itens.length > 1) {
        const ps = itens.slice(0, 12).map(x => ({ x, p: parseQuick(clean(x), d.projects, now) }))
        return { acoes: ps.map(({ x, p }) => { const t = p.title || x; return { tipo: 'criar_tarefa' as const, titulo: t.charAt(0).toUpperCase() + t.slice(1), prazo: p.date, prioridade: p.priority, horas: p.estimate, projeto: P(d, p.projectId) } }), texto: `Preparei ${ps.length} tarefas. Confira e desmarque o que não quiser:` }
      }
      let rest = text.replace(/^\s*(me\s+)?\S+\s*/i, '').replace(/^(uma?\s+)?(tarefa|task|evento|reuniao|reunião|compromisso|nota|lembrete)\s*(de|para|pra|:)?\s*/i, '')
      const p = parseQuick(clean(rest), d.projects, now)
      const kind = /\b(evento|reuniao|compromisso|marca|marque|agenda|agende)\b/.test(n) ? 'event' : /\b(nota|anota|anote|anotar)\b/.test(n) ? 'note' : p.kind
      rest = (p.title || rest).replace(/^uma?\s+(?=\S+\s)/i, '')
      if (!rest.trim()) return { acoes: [], texto: 'Claro! O que você quer criar? Ex.: “cria tarefa revisar OTIF sexta”.' }
      if (kind === 'event') {
        const data = p.date ?? today(now), inicio = p.start ?? usualTime(d, text) ?? '09:00', fim = p.end ?? `${String(Math.min(23, +inicio.slice(0, 2) + 1)).padStart(2, '0')}:${inicio.slice(3)}`
        return { acoes: [{ tipo: 'criar_evento', titulo: rest, data, inicio, fim }], texto: `Marco “${rest}” em ${fmt(data)} das ${inicio} às ${fim}?` }
      }
      if (kind === 'note') return { acoes: [{ tipo: 'criar_nota', titulo: rest, conteudo: `# ${rest}\n\n` }], texto: `Crio a nota “${rest}”?` }
      const prev = p.estimate ? undefined : predictHours(d, rest)
      return { acoes: [{ tipo: 'criar_tarefa', titulo: rest, prazo: p.date, prioridade: p.priority, horas: p.estimate ?? prev?.horas, projeto: P(d, p.projectId) }], texto: `Crio a tarefa “${rest}”${p.date ? ` para ${fmt(p.date)}` : ''}?${prev ? `\n⏱️ Pelas ${prev.base} parecidas que você já fez, deve levar uns ${prev.horas}h.` : ''}` }
    } },
  { id: 'cobranca', label: 'Escrever cobrança ou resposta de uma tarefa', exemplo: 'escreve um e-mail de cobrança do relatório', peso: 4, regras: [/\b(cobranca|cobrar|cobra|follow ?up)\b/, /\b(escreve|escreva|redige|monta|faz)\b.*\b(e-?mail|mensagem|resposta|texto)\b/],
    run: ({ d, text, now }) => {
      const t = findTaskByText(d, text) ?? (ctx.titulo ? d.tasks.find(x => x.title === ctx.titulo) : undefined)
      if (!t) return { acoes: [], texto: 'De qual tarefa? Ex.: “escreve a cobrança da cotação do frete”.' }
      const quem = t.esperando?.quem ?? t.resp, nome = quem ? quem.split(' ')[0] : ''
      const resposta = /\b(resposta|responde|responder)\b/.test(norm(text)) && !/\bcobr/.test(norm(text))
      const prazo = t.due ? (t.due < today(now) ? `estava previsto para ${fmt(t.due)}` : `o prazo é ${fmt(t.due)}`) : ''
      const desde = t.esperando?.desde ? Math.max(0, Math.round((now.getTime() - new Date(t.esperando.desde).getTime()) / 864e5)) : 0
      const corpo = resposta
        ? `Olá${nome ? ' ' + nome : ''}, tudo bem?\n\nSobre “${t.title}”: ${t.status === 'done' ? 'já está concluído ✅' : t.status === 'doing' ? `está em andamento${t.due ? ` e a previsão é ${fmt(t.due)}` : ''}` : `vou cuidar disso${t.due ? ` até ${fmt(t.due)}` : ' em breve'}`}.${t.notes ? `\n\n${t.notes.split('\n')[0]}` : ''}\n\nQualquer dúvida, me avise.\n\nObrigada!`
        : `Olá${nome ? ' ' + nome : ''}, tudo bem?\n\nPassando para lembrar de “${t.title}”${prazo ? ` (${prazo})` : ''}.${desde > 2 ? ` Estou aguardando há ${desde} dias.` : ''} Consegue me dar um retorno${t.due && t.due >= today(now) ? ` até ${fmt(t.due)}` : ' hoje'}?\n\nObrigada!`
      return { acoes: [], texto: `Aqui está ${resposta ? 'a resposta' : 'a cobrança'} ✉️ (toque em 📋 para copiar):\n\n${corpo}` }
    } },
  { id: 'melhor_hora', label: 'Melhor hora para uma tarefa', exemplo: 'qual a melhor hora para fazer o relatório?', peso: 4, regras: [/\b(melhor (hora|horario|momento)|que horas (eu )?(faco|fazer)|quando (eu )?(faco|fazer|encaixo|encaixar)|encaixa)\b/],
    run: ({ d, text, now }) => {
      const t = findTaskByText(d, text) ?? (ctx.titulo ? d.tasks.find(x => x.title === ctx.titulo) : undefined)
      if (!t) return { acoes: [], texto: 'Para qual tarefa? Ex.: “qual a melhor hora para o relatório de OTIF?”.' }
      const precisa = Math.max(30, Math.min(180, (t.estimate ?? 1) * 60))
      // horário em que você mais rende (pelo foco registrado), por faixa de 2h a partir das 7h
      const mapa = mapaFoco(d, 60), porFaixa = mapa[0].map((_, i) => mapa.reduce((s, l) => s + l[i], 0)), pico = porFaixa.some(Boolean) ? 7 * 60 + porFaixa.indexOf(Math.max(...porFaixa)) * 120 : undefined
      const opcoes: { ds: string; a: number; nota: number }[] = []
      for (let i = 0; i < 7; i++) { const x = addDays(now, i), ds = iso(x); if (!(x.getDay() % 6)) continue; if (t.due && ds > t.due && t.due >= today(now)) break
        for (const [a, b] of freeSlots(d, ds, i === 0 ? now.getHours() * 60 + now.getMinutes() + 15 : 0)) if (b - a >= precisa) opcoes.push({ ds, a, nota: i * 60 + (pico !== undefined ? Math.abs(a - pico) / 4 : 0) + (t.priority === 'alta' ? 0 : a < 12 * 60 ? 0 : 10) }) }
      const o = opcoes.sort((x, y) => x.nota - y.nota)[0]
      if (!o) return { acoes: [], texto: `Não achei um espaço livre de ${Math.round(precisa / 6) / 10}h${t.due ? ` antes de ${fmt(t.due)}` : ' nos próximos dias'} 😕 Quer que eu adie o prazo?` }
      const ini = hhmm(o.a), fim = hhmm(o.a + precisa), nome = o.ds === today(now) ? 'hoje' : o.ds === iso(addDays(now, 1)) ? 'amanhã' : `${WD[new Date(o.ds + 'T12:00').getDay()].toLowerCase()} (${fmt(o.ds)})`
      return { acoes: [{ tipo: 'criar_evento', titulo: `Foco: ${t.title}`, data: o.ds, inicio: ini, fim }], texto: `Melhor hora para “${t.title}”: ${nome} das ${ini} às ${fim}${pico !== undefined ? ', perto do horário em que você mais rende' : ''}${t.due ? `, antes do prazo (${fmt(t.due)})` : ''}. Reservo na agenda?` }
    } },
  { id: 'apagar', label: 'Tirar uma reunião ou apagar uma tarefa', exemplo: 'tira aquela reunião de amanhã', peso: 3, regras: [/\b(tira|tire|tirar|cancela|cancele|cancelar|apaga|apague|apagar|deleta|delete|deletar|remove|remova|remover|exclui|exclua|excluir|desmarca|desmarque)\b/],
    run: ({ d, text, now }) => {
      const querEvento = /\b(reuni\w*|evento|call|compromisso|agenda|encontro|bloco)\b/i.test(norm(text))
      const e = acharEvento(d, text, now, querEvento)
      if (e && (querEvento || !findTaskByText(d, text))) { ctx.eventoId = e.ev.id; return { acoes: [{ tipo: 'apagar_evento', id: e.ev.id, data: e.data }], texto: e.ev.repeat ? `Tiro “${e.ev.title}” só de ${fmt(e.data)}? (as outras vezes continuam)` : `Tiro “${e.ev.title}” (${fmt(e.data)} ${e.ev.start}) da agenda?` } }
      const t = findTaskByText(d, text)
      if (t) return { acoes: [{ tipo: 'apagar_tarefa', id: t.id }], texto: `Apago a tarefa “${t.title}”? Ela vai para a lixeira do jeito de sempre (Ctrl+Z desfaz).` }
      return { acoes: [], texto: querEvento ? 'Não achei essa reunião nos próximos dias 🤔 Diga um pedaço do nome, ex.: “cancela a reunião com o fornecedor”.' : 'O que eu tiro? Diga um pedaço do nome da tarefa ou da reunião.' }
    } },
  { id: 'mover_hora', label: 'Mudar o horário de uma reunião', exemplo: 'passa a reunião para 10h', peso: 4, regras: [/\b(muda|mude|mudar|passa|passe|joga|remarca|remarque|move|mova|coloca|bota|empurra|adianta)\b.*\b(\d{1,2}\s*h\b|\d{1,2}:\d{2}|\d{1,2} horas)/],
    run: ({ d, text, now }) => {
      const hm = /\b(\d{1,2})(?:\s*h(?:oras)?|:(\d{2}))\s*(\d{2})?/i.exec(text); if (!hm) return { acoes: [], texto: 'Para que horário?' }
      const ini = `${hm[1].padStart(2, '0')}:${hm[2] ?? hm[3] ?? '00'}`
      const comNome = acharEvento(d, text, now, true), ultimo = ctx.eventoId ? d.events.find(x => x.id === ctx.eventoId) : undefined
      const alvo = comNome ?? (ultimo ? { ev: ultimo, data: ultimo.date } : undefined)
      if (!alvo) { const t = findTaskByText(d, text) ?? (ctx.titulo ? d.tasks.find(x => x.title === ctx.titulo) : undefined); if (t) return { acoes: [{ tipo: 'mover_prazo', id: t.id, prazo: parseQuick(clean(text), d.projects, now).date ?? t.due ?? today(now) }], texto: `“${t.title}” é uma tarefa: mudo o prazo e você ajusta a hora no cartão.` }
        return { acoes: [], texto: 'Qual reunião? Diga um pedaço do nome, ex.: “passa a reunião de inbound para 10h”.' } }
      const p = parseQuick(clean(text.replace(hm[0], ' ')), d.projects, now), data = p.date ?? alvo.data
      const dur = minutos(alvo.ev.end) - minutos(alvo.ev.start), fim = hhmm(minutos(ini) + Math.max(15, dur))
      ctx.eventoId = alvo.ev.id
      return { acoes: [{ tipo: 'mover_evento', id: alvo.ev.id, data, inicio: ini, fim }], texto: `Passo “${alvo.ev.title}” para ${fmt(data)} às ${ini}?` }
    } },
  { id: 'mover', label: 'Mudar o prazo de uma tarefa', exemplo: 'adia o relatório para segunda', peso: 2, regras: [/\b(move|mova|mover|adia|adie|adiar|passa|passe|empurra|remarca|remarque|muda o prazo|mude o prazo|transfere|joga)\b/],
    run: ({ d, text, now }) => {
      const p = parseQuick(clean(text), d.projects, now), t = findTaskByText(d, p.title || text)
      if (!t) return { acoes: [], texto: 'Qual tarefa? Diga um pedaço do nome, ex.: “adia o relatório para segunda”.' }
      const prazo = p.date && p.date !== t.due ? p.date : iso(nextWorkday(new Date((t.due ?? today(now)) + 'T12:00')))
      return { acoes: [{ tipo: 'mover_prazo', id: t.id, prazo }], texto: `Mudo “${t.title}” de ${t.due ? fmt(t.due) : 'sem prazo'} para ${fmt(prazo)}?` }
    } },
  { id: 'concluir', label: 'Concluir uma tarefa', exemplo: 'terminei o dashboard', peso: 2, regras: [/\b(conclui|concluir|conclua|terminei|termina|finalizei|finaliza|acabei|feito|feita|fiz|entreguei|marca como feit\w*)\b/, /\bja (mandei|enviei|resolvi|revisei|fechei|publiquei|atualizei|montei)\b/],
    run: ({ d, text }) => {
      const t = findTaskByText(d, text)
      return t ? { acoes: [{ tipo: 'concluir', id: t.id }], texto: `Uhuu! 🎉 Marco “${t.title}” como concluída?` } : { acoes: [], texto: 'Qual tarefa você terminou? Diga um pedaço do nome.' }
    } },
  { id: 'dia', label: 'Ver a agenda de um dia', exemplo: 'o que tenho amanhã?', regras: [/\b(hoje|amanha|agenda|compromisso|reunio|reuniao|o que tenho|tenho o que|dia)\b/, /\b(segunda|terca|quarta|quinta|sexta|sabado|domingo|\d{1,2}\/\d{1,2})\b/, /\bresumo (do meu dia|de hoje)\b/, /\bresumo (do meu dia|de hoje)\b/],
    run: ({ d, text, now }) => ({ acoes: [], texto: dayText(d, parseQuick(clean(text), d.projects, now).date ?? today(now), now) }) },
  { id: 'semana', label: 'Resumo da semana', exemplo: 'como está minha semana?', regras: [/\b(semana|proximos dias|7 dias)\b/],
    run: ({ d, now }) => ({ acoes: [], texto: `Sua semana:\n${Array.from({ length: 7 }, (_, i) => { const ds = iso(addDays(now, i)), e = eventsOn(d.events, ds).length, t = open(d).filter(x => x.due === ds).length; return `• ${WD[addDays(now, i).getDay()].slice(0, 3)} ${fmt(ds)}: ${e || t ? [e && plural(e, 'compromisso', 'compromissos'), t && plural(t, 'entrega', 'entregas')].filter(Boolean).join(' · ') : 'livre'}` }).join('\n')}` }) },
  { id: 'lista_feitas', label: 'Ver o que já concluí', exemplo: 'o que eu terminei essa semana?', peso: 5, regras: [/\b(o que|quais|que|quais tarefas|que tarefas)( e que)?( eu)?( ja)? (terminei|conclui|fiz|entreguei|finalizei)\b/, /^(?!quant).*\b(tarefas|entregas) (que )?(eu )?(ja )?(concluidas|terminadas|feitas|fiz|terminei|conclui)\b/],
    run: ({ d, n, now }) => {
      const hoje = today(now), ini = iso(startOfWeek(now, d.settings.weekStart))
      const [de, ate, nome] = /\bontem\b/.test(n) ? [iso(addDays(now, -1)), iso(addDays(now, -1)), 'ontem'] : /\bhoje\b/.test(n) ? [hoje, hoje, 'hoje'] : /\bmes\b/.test(n) ? [hoje.slice(0, 8) + '01', hoje, 'neste mês']
        : /semana (passada|anterior)/.test(n) ? [iso(addDays(startOfWeek(now, d.settings.weekStart), -7)), iso(addDays(startOfWeek(now, d.settings.weekStart), -1)), 'na semana passada'] : [ini, hoje, 'nesta semana']
      const xs = d.tasks.filter(t => t.status === 'done' && t.doneAt && t.doneAt.slice(0, 10) >= de && t.doneAt.slice(0, 10) <= ate).sort((a, b) => b.doneAt!.localeCompare(a.doneAt!))
      return { acoes: [], texto: xs.length ? `Você concluiu ${plural(xs.length, 'tarefa', 'tarefas')} ${nome}:\n${list(xs.slice(0, 20).map(t => `${t.title} (${fmt(t.doneAt!.slice(0, 10))})`), '')}` : `Nenhuma tarefa concluída ${nome} ainda.` }
    } },
  { id: 'esperando', label: 'Ver de quem espero resposta', exemplo: 'de quem estou esperando resposta?', peso: 5, regras: [/\b(quem|quais|o que|que)\b.*\b(esperando|aguardando|me deve\w*)\b/, /\b(esperando|aguardando) (resposta|retorno)\b/],
    run: ({ d, now }) => {
      const xs = open(d).filter(t => t.esperando).sort((a, b) => a.esperando!.desde.localeCompare(b.esperando!.desde))
      return { acoes: [], texto: xs.length ? `Você está esperando:\n${list(xs.map(t => { const n = Math.max(0, Math.round((new Date(today(now) + 'T12:00').getTime() - new Date(t.esperando!.desde.slice(0, 10) + 'T12:00').getTime()) / 864e5)); return `**${t.esperando!.quem}**: ${t.title} (há ${plural(n, 'dia', 'dias')})` }), '')}\n\nQuer que eu escreva a cobrança? Diga “escreve a cobrança de [tarefa]”.` : 'Ninguém está te devendo resposta. Para marcar, abra a tarefa e preencha “Esperando por”.' }
    } },
  { id: 'lembretes', label: 'Ver meus lembretes', exemplo: 'quais lembretes eu tenho?', peso: 5, regras: [/\b(quais|meus|ver|mostra|que|tenho)\b.*\blembretes\b/],
    run: ({ d, now }) => {
      const xs = (d.lembretes ?? []).filter(l => !l.done && (l.lugar || new Date(l.at) >= now)).sort((a, b) => a.at.localeCompare(b.at))
      return { acoes: [], texto: xs.length ? `Seus lembretes 🔔\n${list(xs.slice(0, 15).map(l => { if (l.lugar) return `${l.texto} (ao chegar em ${d.settings.lugares?.find(x => x.id === l.lugar)?.nome ?? 'um lugar salvo'})`; const x = new Date(l.at), ds = iso(x); return `${l.texto}: ${ds === today(now) ? 'hoje' : ds === iso(addDays(now, 1)) ? 'amanhã' : `${WD[x.getDay()].toLowerCase()}, ${fmt(ds)}`} às ${hhmm(x.getHours() * 60 + x.getMinutes())}` }), '')}` : 'Nenhum lembrete marcado. Diga, por exemplo, “me lembra de ligar pro fornecedor às 15h”.' }
    } },
  { id: 'atrasadas', label: 'Ver o que está atrasado', exemplo: 'o que está atrasado?', regras: [/\b(atrasad|atraso|vencid|passou do prazo|passaram do prazo|perdi o prazo|fora do prazo)\w*/, /\b(passaram|passou|estourou|estouraram) (do|o) prazo\b/],
    run: ({ d, now }) => { const m = metrics(d); if (m.overdue >= 3) return { acoes: [], texto: `Estão atrasadas (${m.overdue}):\n\n| Tarefa | Era para | Atraso |\n|---|---|---|\n${m.overdueList.slice(0, 12).map(t => `| ${t.title.replace(/\|/g, '/')} | ${fmt(t.due)} | ${Math.round((new Date(today(now) + 'T12:00').getTime() - new Date(t.due + 'T12:00').getTime()) / 864e5)} dias |`).join('\n')}\n\nQuer que eu adie? Diga “adia [tarefa] para [dia]”.` }
      return { acoes: [], texto: m.overdue ? `Estão atrasadas:\n${list(m.overdueList.map(t => `${t.title}: era ${fmt(t.due)}, ${plural(Math.round((new Date(today(now) + 'T12:00').getTime() - new Date(t.due + 'T12:00').getTime()) / 864e5), 'dia', 'dias')} de atraso`), '')}\n\nQuer que eu adie? Diga “adia [tarefa] para [dia]”.` : 'Nada atrasado! 🎉' } } },
  { id: 'prioridade', label: 'O que fazer agora', exemplo: 'por onde eu começo?', regras: [/\b(prioridade|priorizar|comeco|começo|agora|primeiro|urgente|importante|o que (eu )?faco)\b/],
    run: ({ d, now }) => { const top = priorities(d, now).slice(0, 3); return { acoes: [], texto: top.length ? `Eu começaria por:\n${top.map((t, i) => `${i + 1}. ${t.title}${t.due ? ` — ${fmt(t.due)}` : ''}${t.priority === 'alta' ? ' 🔥' : ''}`).join('\n')}` : 'Nenhuma tarefa aberta. Aproveita! ☕' } } },
  { id: 'risco', label: 'Ver o que está em risco', exemplo: 'tem algo em risco?', regras: [/\b(risco|arriscad|perigo|apertad)\w*/],
    run: ({ d, now }) => {
      const m = metrics(d), f = lateForecast(d, now)
      const partes = [m.atRisk.length ? `Em risco (pouco tempo para as horas estimadas):\n${list(m.atRisk.map(t => `${t.title} — ${fmt(t.due)}`), '')}` : '',
        f.risco.length ? `🔮 No seu ritmo (~${f.ritmo}h por dia útil), estas devem atrasar:\n${list(f.risco.map(x => `${x.t.title} — ${fmt(x.t.due)} (faltam ~${x.falta}h)`), '')}` : '']
        .filter(Boolean)
      const pr = projectRisk(d, now).filter(r => r.nivel !== 'ok')
      if (pr.length) partes.push(`📁 Projetos: ${pr.map(r => `${r.nivel === 'risco' ? '🔴' : '🟡'} ${r.nome} (${r.motivo})`).join(' · ')}`)
      return { acoes: [], texto: partes.length ? partes.join('\n\n') : `Nada em risco agora 👍 No seu ritmo (~${f.ritmo}h por dia útil) dá tudo certo.` }
    } },
  { id: 'progresso', label: 'Ver meus números', exemplo: 'como estou indo?', regras: [/\b(quantas|quantos|progresso|como (eu )?(estou|to) indo|numeros|indicador|desempenho|no prazo)\b/, /\bquant[ao]s? (tarefas|entregas)( eu)? (conclu|termin|fiz|entreg)/, /^quant[ao]s?\b/],
    run: ({ d }) => { const m = metrics(d); return { acoes: [], texto: `Seus números:\n• ${plural(m.open, 'tarefa aberta', 'tarefas abertas')} (${m.openHours}h estimadas)\n• ${plural(m.overdue, 'atrasada', 'atrasadas')} · ${plural(m.atRisk.length, 'em risco', 'em risco')}\n• ${m.onTimeRate}% entregue no prazo` } } },
  { id: 'resumo', label: 'Relatório para o gestor', exemplo: 'faz um resumo pro gestor', regras: [/\b(resumo|relatorio|status|report|gestor|chefe|teams)\b/],
    run: ({ d, now }) => {
      const ws = iso(startOfWeek(now, d.settings.weekStart)), m = metrics(d)
      const done = d.tasks.filter(t => t.doneAt && t.doneAt >= ws), next = open(d).filter(t => t.due && t.due <= iso(addDays(now, 7)))
      const conteudo = [`# Status · semana de ${fmt(ws)}`, '', '## ✓ Concluído', ...(done.length ? done.map(t => `- ${t.title}`) : ['- —']), '', '## → Próximos passos', ...(next.length ? next.map(t => `- ${t.title} — ${fmt(t.due)}`) : ['- —']), '', '## ⚠ Riscos', ...([...m.overdueList, ...m.atRisk].length ? [...m.overdueList, ...m.atRisk].map(t => `- ${t.title} — ${fmt(t.due)}`) : ['- Sem riscos'])].join('\n')
      return { acoes: [{ tipo: 'criar_nota', titulo: `Status ${fmt(ws)}`, conteudo }], texto: `${conteudo.replace(/^#+ /gm, '')}\n\nQuer que eu salve como nota?` }
    } },
  { id: 'planejar', label: 'Planejar minha semana', exemplo: 'planeja minha semana', peso: 2, regras: [/\b(planeja|planejar|planeje|organiza|organizar|organize|bloco|blocos|distribui)\b/],
    run: ({ d, now }) => { const p = planWeek(d, now); return { acoes: p.acoes, texto: planText(p) } } },
  { id: 'semanal', label: 'Relatório semanal', exemplo: 'gera o relatório semanal', peso: 3, regras: [/\b(relatorio|report|resumo) (semanal|da semana)\b/, /\bsemanal\b/],
    run: ({ d, now }) => { const r = weeklyReport(d, now); return { acoes: [{ tipo: 'criar_nota', titulo: r.title, conteudo: r.body }], texto: `${r.title}: ${r.feitas} entregas e ${Math.round(r.horas * 10) / 10}h registradas. Quer salvar como nota? (Em Painel → Relatório semanal dá para gerar PDF ou mandar por e-mail.)` } } },
  { id: 'buscar', label: 'Procurar nas notas', exemplo: 'procura notas sobre estoque', regras: [/\b(procura|procure|busca|busque|acha|ache|encontra|onde (esta|fica|anotei))\b/],
    run: ({ d, text }) => {
      const q = words(text).filter(w => !/^(procura|procure|busca|busque|acha|ache|encontra|notas?|sobre|onde|esta|anotei)$/.test(w))
      const hits = [...d.notes, ...diarioComoNotas(d)].filter(n => !n.trashed && !n.privada && q.some(w => norm(n.title + ' ' + n.body).includes(w))).slice(0, 6)
      return { acoes: [], texto: hits.length ? `Achei nas notas:\n${list(hits.map(n => `${n.icon ?? '📄'} ${n.title}`), '')}` : `Não achei nada sobre “${q.join(' ')}” nas notas.` }
    } },
  { id: 'lembrete', label: 'Criar um lembrete', exemplo: 'me lembra de ligar pro fornecedor às 15h', peso: 3, regras: [/\b(me lembr\w*|lembre-me|me avis\w*|lembrete|me notific\w*|nao (me )?deix\w* (eu )?esquecer)\b/],
    run: ({ d, text, now }) => {
      const lg = lugarNoTexto(text, d.settings.lugares)
      if (lg.lugar) { const r = reminderFrom(d, lg.resto, now); return { acoes: [{ tipo: 'lembrete', texto: r.texto, at: LONGE, lugar: lg.lugar.id, lugarNome: lg.lugar.nome }], texto: `Combinado! Te aviso quando você chegar em ${lg.lugar.nome} 📍` } }
      if (/\bquando (?:eu )?cheg/i.test(text) && !(d.settings.lugares ?? []).length) return { acoes: [], texto: 'Para lembrar por lugar, salve o lugar antes em Ajustes → Lembretes e foco → 📍 Lugares (ex.: “Empresa”). Depois é só dizer “me lembra de X quando chegar na empresa”.' }
      const r = reminderFrom(d, text, now)
      if (!r.texto) return { acoes: [], texto: 'Claro! Do que eu te lembro, e quando? Ex.: “me lembra de ligar pro fornecedor às 15h”.' }
      return { acoes: [{ tipo: 'lembrete', texto: r.texto, at: r.at }], texto: `Combinado! Te aviso ${r.quando} 🔔` }
    } },
  { id: 'reuniao', label: 'Começar uma reunião', exemplo: 'começar reunião de inbound', peso: 3, regras: [/\b(comec\w*|inicia\w*|abr\w*|modo)\s+(a\s+|uma\s+)?reuniao\b/],
    run: ({ text }) => ({ acoes: [], reuniao: text.replace(/^.*?reuni[aã]o\s*(de|sobre|com)?\s*/i, '').trim() || undefined, texto: 'Abrindo o modo reunião ⏱️ Eu anoto as tarefas no final!' }) },
  { id: 'recibo', label: 'Imprimir o recibo do dia', exemplo: 'imprime meu dia', peso: 2, regras: [/\b(imprime|imprimir|imprima|recibo|maquina de escrever|resumo do dia)\b/],
    run: () => ({ acoes: [], recibo: true, texto: 'Ligando a impressorinha… 🧾✨' }) },
  { id: 'gasto', label: 'Anotar um gasto', exemplo: 'gastei 35 no mercado', peso: 3, regras: [/\b(gastei|paguei|comprei|torrei|despesa|gasto de)\b/],
    run: ({ d, text, now }) => {
      if (/\b(quanto|resumo|total|meus gastos)\b/.test(norm(text))) {
        const m = monthSpend(d, iso(now).slice(0, 7))
        return { acoes: [], texto: m.total ? `Neste mês você gastou ${brl(m.total)} 💸\n${list(m.porCat.slice(0, 4).map(([c, v]) => `${c}: ${brl(v)}`), '')}` : 'Nenhum gasto anotado neste mês ainda 🌱' }
      }
      const g = parseGasto(text)
      if (!g) return { acoes: [], texto: 'Quanto foi e com o quê? Ex.: “gastei 35 no mercado”.' }
      return { acoes: [{ tipo: 'gasto', valor: g.valor, desc: g.desc, cat: g.cat, data: today(now) }], texto: `Anoto ${brl(g.valor)} em ${g.cat} (${g.desc})?` }
    } },
  { id: 'gastos', label: 'Ver meus gastos', exemplo: 'quanto gastei esse mês?', peso: 2, regras: [/\b(quanto (eu )?(ja )?gastei|meus gastos|gastos d[oa] (mes|semana)|resumo (de|dos) gastos)\b/, /\bquanto (eu )?(ja )?(gastei|paguei)\b/],
    run: ({ d, now }) => {
      const m = monthSpend(d, iso(now).slice(0, 7))
      return { acoes: [], texto: m.total ? `Neste mês você gastou ${brl(m.total)} 💸\n${list(m.porCat.slice(0, 4).map(([c, v]) => `${c}: ${brl(v)}`), '')}` : 'Nenhum gasto anotado neste mês ainda 🌱' }
    } },
  { id: 'meta', label: 'Criar ou ver metas', exemplo: 'minha meta é ler 4 livros até dezembro', peso: 2, regras: [/\b(meta|metas|objetivo|objetivos|okr)\b/],
    run: ({ d, text, now }) => {
      const n = norm(text), ms = (d.metas ?? []).filter(m => !m.done)
      if (/\b(como|quais|minhas|ver|status)\b/.test(n) && !/\b(e|sera)\s+\w/.test(n.replace(/^.*?\bmeta\b/, ''))) {
        return { acoes: [], texto: ms.length ? `Suas metas 🎯\n${list(ms.map(m => `${m.title} — ${Math.round(goalProgress(d, m) * 100)}%`), '')}` : 'Você ainda não tem metas. Diga, por ex.: “minha meta é ler 4 livros até dezembro”.' }
      }
      const rest = text.replace(/^.*?\b(meta|objetivo|okr)s?\b\s*(e|é|eh|de|:|nova|do mes)?\s*/i, '')
      const p = parseQuick(clean(rest), d.projects, now), alvo = rest.match(/\b(\d+)\s+\w+/)?.[1]
      const titulo = cap((p.title || rest).replace(/\s+(ate|até)\s*$/i, '').trim())
      if (!titulo) return { acoes: [], texto: 'Qual é a meta? Ex.: “minha meta é ler 4 livros até dezembro”.' }
      return { acoes: [{ tipo: 'criar_meta', titulo, prazo: p.date, alvo: alvo ? +alvo : undefined }], texto: `Que meta linda! 🎯 Crio “${titulo}”?` }
    } },
  { id: 'revisao', label: 'Revisão da semana', exemplo: 'faz minha revisão da semana', peso: 3, regras: [/\b(revisao|retrospectiva|retro)\b/, /\bcomo foi (a |minha )?semana\b/],
    run: ({ d, now }) => {
      const r = weeklyReview(d, now)
      return { acoes: [{ tipo: 'criar_nota', titulo: r.title, conteudo: r.body }], texto: `Montei sua revisão: ${r.feitas} ${r.feitas === 1 ? 'coisa feita' : 'coisas feitas'} e ${r.travadas} ${r.travadas === 1 ? 'pendência' : 'pendências'}. Salvo como nota? 📝` }
    } },
  { id: 'foco', label: 'Começar um foco (Pomodoro)', exemplo: 'quero focar 25 minutos', peso: 2, regras: [/\b(pomodoro|focar|modo foco|me concentrar|concentrar)\b/],
    run: ({ d, now }) => {
      const t = priorities(d, now)[0]
      return t ? { acoes: [], foco: true, texto: `Bora! 🍅 25 minutos em “${t.title}”. Eu fico quietinha aqui.` } : { acoes: [], texto: 'Você não tem tarefas abertas para focar 🌿 Cria uma e eu cronometro!' }
    } },
  { id: 'planejar_dia', label: 'Planejar o dia nos horários livres', exemplo: 'planeja meu dia', peso: 3, regras: [/\b(planej\w*|organiz\w*|mont\w*)\s+(o\s+|meu\s+)?dia\b/, /\bencaix\w*\s+(as\s+)?tarefas\b/],
    run: ({ d, now }) => planejarDia(d, now) },
  { id: 'formula', label: 'Fórmula do Excel', exemplo: 'fórmula de procv', peso: 3, regras: [/\b(formula|procv|procx|vlookup|xlookup|somase\w*|cont\s?se\w*|seerro|excel)\b/],
    run: ({ text, n }) => ({ acoes: [], texto: formulaExcel(text, n) }) },
  { id: 'numeros', label: 'Perguntar sobre seus números', exemplo: 'quanto entreguei no prazo em novembro?', peso: 3, regras: [/\bquant\w*\s+(eu\s+)?(entreguei|conclui|terminei|fiz|horas)\b/, /\b(grafico|meus numeros)\b/],
    run: ({ d, n, now }) => ({ acoes: [], ...perguntaNumeros(d, n, now) }) },
  { id: 'fim_dia', label: 'Resumo falado do dia', exemplo: 'fala como foi meu dia', peso: 3, regras: [/\b(fala|conta|resume)\s+(como\s+foi\s+)?(o\s+)?meu\s+dia\b/, /\bresumo falado\b/],
    run: ({ d, now }) => ({ acoes: [], falar: true, texto: resumoFalado(d, now) }) },
  { id: 'ajuda', label: 'Abrir a ajuda', exemplo: 'como faço para proteger uma página?', peso: 2, regras: [/\bcomo (?:eu )?(?:fa[cç]o|uso|consigo|coloco|mudo|ativo|ligo)\b/, /\b(?:central de )?ajuda\b/],
    run: ({ text }) => { const q = text.replace(/^.*?\bcomo (?:eu )?(?:fa[cç]o|uso|consigo|coloco|mudo|ativo|ligo)\s*(?:para|pra)?\s*/i, '').replace(/\b(?:central de )?ajuda\b/i, '').replace(/[?!.]/g, '').trim()
      const r = buscarAjuda(q)[0]
      return { acoes: [], ajuda: q, texto: q && r ? `**${r.t}**\n\n${r.r}\n\nAbri a ajuda caso queira ver mais.` : 'Abri a central de ajuda para você. É só buscar o que precisa. ❓' } } },
  { id: 'jogo', label: 'Joguinho de pausa', exemplo: 'quero jogar', peso: 2, regras: [/\b(jog\w*|joguinho|minigame|mini jogo)\b/],
    run: () => ({ acoes: [], jogo: true, texto: 'Bora uma pausa de 1 minuto! ⭐ Pega as estrelas e foge da chuva.' }) },
  { id: 'tema', label: 'Trocar o tema', exemplo: 'muda o tema para morango', regras: [/\b(tema|cor do app|visual)\b/],
    run: ({ n }) => {
      const T: Record<string, string> = { ...Object.fromEntries(TEMAS_ROUPA.map(x => [x.id, x.id])), cafe: 'cafe', vinho: 'vinho', oliva: 'oliva', noite: 'noite', creme: 'creme', morango: 'morango', nuvem: 'nuvem', jardim: 'jardim', lavanda: 'lavanda', bruxinha: 'bruxinha', gotico: 'gotico', abobora: 'abobora', menta: 'menta', oceano: 'oceano', sakura: 'sakura', meianoite: 'meianoite', aurora: 'aurora', grafite: 'grafite', floresta: 'floresta', cereja: 'cereja', ambar: 'ambar', galaxia: 'galaxia', neon: 'neon', chocolate: 'chocolate', petroleo: 'petroleo', vulcao: 'vulcao', uva: 'uva', pessego: 'pessego', limao: 'limao', ceu: 'ceu', areia: 'areia', algodao: 'algodao', coral: 'coral', papel: 'papel', matcha: 'matcha', raposa: 'kitsune', fantasminha: 'fantasma', cogumelo: 'bosque', mariposa: 'mariposa', dragoes: 'dragao', signos: 'zodiaco', contraste: 'contraste', 'alto contraste': 'contraste', show: 'show', praia: 'praia', festa: 'festa', escritorio: 'escritorio', 'escritório': 'escritorio', realeza: 'realeza', espaco: 'espaco', 'espaço': 'espaco', primavera: 'primavera', cozinha: 'cozinha', magia: 'magia', atelie: 'atelie', 'ateliê': 'atelie', 'meia-noite': 'meianoite', 'âmbar': 'ambar', 'galáxia': 'galaxia', 'petróleo': 'petroleo', 'vulcão': 'vulcao', 'pêssego': 'pessego', 'limão': 'limao', 'céu': 'ceu', 'algodão': 'algodao' }
      const t = Object.keys(T).find(k => n.includes(k))
      return t ? { acoes: [], tema: T[t], texto: `Prontinho, tema ${t} ✨` } : { acoes: [], texto: `Qual tema? ${Object.keys(T).join(', ')}.` }
    } },
]

/** Frases de exemplo para o modelo de aprendizado de máquina (o que você ensina soma a isso). */
const BASE: Record<string, string[]> = {
  ajuda: ['o que voce sabe fazer', 'me ajuda', 'quais comandos', 'como funciona', 'o que da pra pedir', 'como te uso', 'quais sao suas funcoes', 'nao sei o que pedir', 'me ensina a usar'],
  oi: ['oi', 'ola kai', 'bom dia', 'e ai tudo bem', 'opa', 'boa tarde', 'boa noite', 'oie', 'tudo bom', 'cheguei'],
  valeu: ['obrigada', 'valeu', 'muito obrigado', 'amei', 'perfeito', 'brigadao', 'show', 'otimo obrigada', 'voce e demais'],
  criar: ['cria uma tarefa', 'adiciona tarefa', 'anota isso', 'marca uma reuniao', 'nova tarefa', 'coloca na agenda', 'preciso fazer', 'agenda uma call',
    'bota na lista', 'tenho que entregar', 'inclui uma atividade', 'registra uma pendencia', 'cadastra tarefa', 'quero adicionar uma tarefa', 'nova atividade pra sexta'],
  mover: ['adia essa tarefa', 'muda o prazo', 'passa pra semana que vem', 'empurra pra segunda', 'remarca o relatorio', 'joga pra frente', 'prorroga a entrega', 'nao vou conseguir hoje deixa pra amanha', 'troca a data', 'atrasa um dia'],
  concluir: ['terminei', 'ja fiz', 'pode marcar como feito', 'finalizei o relatorio', 'acabei', 'entreguei', 'pronto ta feito', 'resolvido', 'consegui terminar', 'fechei a planilha', 'enviei o relatorio'],
  dia: ['o que tenho hoje', 'minha agenda', 'tenho reuniao amanha', 'quais compromissos', 'o que tem pra sexta', 'como ta meu dia', 'tenho algo marcado', 'que horas e a reuniao', 'qual meu proximo compromisso', 'to livre amanha', 'resumo do meu dia', 'me da um resumo do dia'],
  semana: ['como esta minha semana', 'proximos dias', 'visao da semana', 'resumo da semana', 'o que vem por ai', 'agenda da semana', 'semana que vem ta cheia'],
  atrasadas: ['o que esta atrasado', 'tarefas vencidas', 'perdi algum prazo', 'o que passou do prazo', 'pendencias atrasadas', 'to devendo alguma coisa', 'esqueci algo', 'o que ficou pra tras', 'quais tarefas estao atrasadas e ha quantos dias'],
  lista_feitas: ['o que eu terminei essa semana', 'o que eu fiz hoje', 'quais tarefas conclui', 'tarefas concluidas do mes', 'o que entreguei ontem', 'o que ja fiz esse mes'],
  esperando: ['de quem estou esperando resposta', 'quem esta me devendo retorno', 'o que estou aguardando', 'quais tarefas estao esperando alguem'],
  lembretes: ['quais lembretes eu tenho', 'meus lembretes', 'mostra os lembretes marcados', 'que lembretes tenho hoje'],
  prioridade: ['por onde comeco', 'o que faco agora', 'qual a prioridade', 'o que e mais urgente', 'me da um foco', 'to perdida', 'o que e mais importante', 'qual a proxima tarefa', 'me orienta'],
  risco: ['tem algo em risco', 'o que pode atrasar', 'ta apertado', 'algum perigo', 'vou dar conta', 'tem gargalo', 'capacidade da semana'],
  progresso: ['como estou indo', 'meus numeros', 'quantas tarefas tenho', 'meu desempenho', 'estou produtiva', 'quantas entreguei', 'meu otif', 'minha taxa de entrega'],
  resumo: ['faz um resumo pro gestor', 'status da semana', 'relatorio pro chefe', 'report pro teams', 'texto pra mandar pra lider', 'status report', 'atualizacao pro time'],
  planejar: ['planeja minha semana', 'organiza meu dia', 'distribui as tarefas', 'cria blocos de foco', 'monta minha agenda', 'encaixa as tarefas no calendario', 'me ajuda a organizar'],
  buscar: ['procura nas notas', 'onde anotei', 'acha a nota', 'busca sobre estoque', 'tenho alguma anotacao sobre', 'encontra o documento', 'pesquisa nas paginas'],
  lembrete: ['me lembra de ligar', 'me avisa daqui a pouco', 'lembrete pra amanha', 'me lembra em 30 minutos', 'nao me deixa esquecer', 'me cutuca depois', 'avisa quando der 15h', 'me chama em uma hora'],
  reuniao: ['comecar reuniao', 'abre o modo reuniao', 'vou entrar numa call', 'ata da reuniao', 'inicia a reuniao de alinhamento'],
  recibo: ['imprime meu dia', 'quero o recibo', 'imprime o resumo', 'maquina de escrever', 'extrato do dia', 'cupom do dia'],
  tema: ['muda o tema', 'troca a cor', 'quero outro visual', 'tema morango', 'deixa rosa', 'modo escuro', 'muda a aparencia'],
  gasto: ['gastei 30 no mercado', 'paguei a conta de luz', 'comprei um lanche', 'anota um gasto', 'uber 25 reais', 'despesa com farmacia', 'torrei 50 no ifood', 'foi 80 de gasolina'],
  gastos: ['quanto gastei', 'meus gastos do mes', 'resumo financeiro', 'onde to gastando mais', 'quanto foi com comida', 'como estao minhas financas'],
  meta: ['minha meta e', 'quero criar um objetivo', 'como estao minhas metas', 'meta do mes', 'objetivo do trimestre', 'quero ler 5 livros esse ano', 'progresso das metas'],
  semanal: ['relatorio semanal', 'report da semana', 'resumo semanal pro email', 'manda o semanal', 'gera o relatorio da semana'],
  revisao: ['revisao da semana', 'como foi minha semana', 'retrospectiva', 'faz uma retro', 'fechamento da semana', 'o que deu certo essa semana'],
  foco: ['quero focar', 'comeca um pomodoro', 'modo foco', 'preciso me concentrar', 'liga o cronometro', '25 minutos de foco', 'me ajuda a nao procrastinar'],
}
/** Quanto o modelo acerta frases que nunca viu (validação "deixa um de fora"), em %. */
/** Exemplos de fábrica + o exemplo e o nome de cada intenção. */
const TREINO: Record<string, string[]> = Object.fromEntries(Object.entries(BASE).map(([k, xs]) => { const i = INTENTS.find(x => x.id === k); return [k, i ? [...xs, i.exemplo, i.label] : xs] }))
/** datas, dias e palavras de ligação que não mudam o assunto do pedido */
const NEUTRA = /^(hoje|amanha|ontem|segunda|terca|quarta|quinta|sexta|sabado|domingo|feira|dia|semana|mes|proxim[ao]s?|que|vem|passad[ao]|favor|por|oque|quais|qual|mim|gente|aqui|sou|sera|algo|alguma|coisa|coisas|\d[\d/:h]*)$/
/**
 * A frase inteira é sobre esta intenção? "o que está atrasado?" sim; "o que falta no relatório de OTIF?" não (sobra "falta", "otif").
 * Quando sobra assunto, a resposta pronta das regras não serve e o cérebro grande responde.
 */
export function coberta(text: string, intent: string): boolean {
  const i = INTENTS.find(x => x.id === intent); if (!i) return false
  const conhecidas = new Set([...(TREINO[intent] ?? []), ...INTENTS.filter(x => x.id === intent).flatMap(x => [x.exemplo, x.label])].flatMap(words))
  return words(text).every(w => NEUTRA.test(w) || conhecidas.has(w) || (w.length > 4 && [...conhecidas].some(c => c.length > 4 && c.slice(0, 5) === w.slice(0, 5))))
}
const amostras = (taught: Taught[]) => [...Object.entries(TREINO).flatMap(([label, xs]) => xs.map(text => ({ text, label }))), ...taught.map(t => ({ text: t.frase, label: t.intent, weight: t.peso ?? 2 }))]
export const brainAccuracy = (taught: Taught[] = []) => Math.round(accuracy(amostras(taught)) * 100)
/** A mesma medida sem travar a tela (null = cancelada no meio). */
export const brainAccuracyAosPoucos = async (taught: Taught[], parou: () => boolean) => { const a = await accuracyAosPoucos(amostras(taught), parou); return a === null ? null : Math.round(a * 100) }
let cache: { key: string; m: Model } | null = null
/** Treina (ou reaproveita) o modelo com os exemplos + o que você ensinou. */
function brain(taught: Taught[] = []) {
  const key = taught.map(t => t.frase + t.intent + (t.peso ?? '')).join('|')
  if (cache?.key === key) return cache.m
  cache = { key, m: train(amostras(taught)) }; return cache.m
}

/** Escolhe a intenção: primeiro o que você ensinou, depois as regras e, se elas não bastarem, o modelo de ML. */
export function detect(text: string, taught: Taught[] = []): { intent?: Intent; score: number; ml?: boolean; top?: { label: string; p: number }[] } {
  const n = norm(text)
  let best: Taught | undefined, bs = 0
  for (const t of taught) { const s = t.frase === n ? 1 : similar(t.frase, n) * (t.peso === 1 ? .9 : 1); if (s > bs) { bs = s; best = t } }
  if (best && bs >= 0.6) return { intent: INTENTS.find(i => i.id === best!.intent), score: 10 }
  let win: Intent | undefined, ws = 0
  for (const i of INTENTS) {
    const hits = i.regras.filter(r => r.test(n)).length
    const s = hits * (i.peso ?? 1)
    if (s > ws) { ws = s; win = i }
  }
  const p = predict(brain(taught), text)
  if (!win) {
    if (p.label && p.conf >= 0.45 && p.known >= 0.4) return { intent: INTENTS.find(i => i.id === p.label), score: p.conf, ml: true, top: p.top }
  } else if (ws <= 1 && p.label && p.label !== win.id && p.conf >= 0.8 && p.known >= 0.7) {
    // regra fraca (1 pista) contra um modelo muito confiante: o modelo desempata
    return { intent: INTENTS.find(i => i.id === p.label), score: p.conf, ml: true, top: p.top }
  }
  return { intent: win, score: ws, top: p.top }
}

/** Responde a uma frase — se forem vários pedidos ("cria X e me lembra às 15h"), resolve um por um. */
/** Contexto da conversa: o último assunto (tarefa) de que se falou, para entender "isso", "ela", "essa tarefa". */
const ctx: { titulo?: string; eventoId?: string; pedido?: string; intent?: string; vistos?: string[] } = {}
export function resolveRefs(text: string, titulo?: string): string {
  if (!titulo) return text
  return text.replace(/\b(essa tarefa|esta tarefa|essa entrega|a [uú]ltima( tarefa)?|isso|isto|ela|dela)\b/i, m => /^dela$/i.test(m) ? `de ${titulo}` : titulo)
}
export function kai(d: Data, text: string, taught: Taught[] = [], now = new Date()): KaiReply {
  // pronomes só valem se a frase não tem outro assunto claro
  if (ctx.titulo && /\b(essa tarefa|esta tarefa|essa entrega|a [uú]ltima|isso|isto|ela|dela)\b/i.test(text) && text.split(/\s+/).length <= 9) text = resolveRefs(text, ctx.titulo)
  // "e a outra?": repete o último pedido, pulando o que já foi mostrado
  if (ctx.pedido && /^\s*e (a|o) (outr[ao]|proxim[ao]|seguinte|de baixo)\s*\??\s*$/i.test(norm(text))) {
    const vistos = new Set(ctx.vistos ?? [])
    const r = kaiAll({ ...d, tasks: d.tasks.filter(x => !vistos.has(x.id)), events: d.events.filter(x => !vistos.has(x.id)) }, ctx.pedido, taught, now)
    const ids = r.acoes.map(x => (x as { id?: string }).id).filter(Boolean) as string[]
    if (!ids.length) return { acoes: [], texto: 'Não achei outra 🤔 Diga um pedaço do nome.' }
    ctx.vistos = [...vistos, ...ids]; const t = d.tasks.find(x => x.id === ids[0]); if (t) ctx.titulo = t.title; return r
  }
  const r = kaiAll(d, text, taught, now)
  const ids = r.acoes.map(x => (x as { id?: string }).id).filter(Boolean) as string[]
  if (ids.length) { ctx.pedido = text; ctx.vistos = ids }
  const a = r.acoes.find(x => (x as { titulo?: string }).titulo) as { titulo?: string } | undefined
  const t = (r.acoes.find(x => 'id' in x) as { id?: string } | undefined)?.id
  if (a?.titulo) ctx.titulo = a.titulo; else if (t) ctx.titulo = d.tasks.find(x => x.id === t || x.id.startsWith(t))?.title ?? ctx.titulo
  return r
}
function kaiAll(d: Data, text: string, taught: Taught[] = [], now = new Date()): KaiReply {
  const parts = splitCompound(text)
  if (parts.length < 2) return kaiOne(d, text, taught, now)
  // "cria X e me lembra às 15h": o lembrete sem assunto herda o assunto do pedido anterior
  let last = ''
  const rs = parts.map(p => {
    let r = kaiOne(d, p, taught, now)
    if (r.intent === 'lembrete' && !r.acoes.length && last) r = kaiOne(d, `me lembra de ${last} ${p.replace(/^.*?(lembr\w*|avis\w*)\s*(de|que)?\s*/i, '')}`, taught, now)
    const a = r.acoes[0] as { titulo?: string } | undefined; if (a?.titulo) last = a.titulo
    return r
  })
  if (rs.every(r => r.naoEntendi)) return kaiOne(d, text, taught, now)
  const ok = rs.filter(r => !r.naoEntendi)
  return { ...ok[0], acoes: ok.flatMap(r => r.acoes), texto: `Entendi ${ok.length} pedidos 🧩\n\n${ok.map((r, i) => `${i + 1}. ${r.texto}`).join('\n')}${rs.length > ok.length ? '\n\n(uma parte eu não entendi — pode repetir separado?)' : ''}`, intent: ok[0].intent }
}
function kaiOne(d: Data, text: string, taught: Taught[] = [], now = new Date()): KaiReply {
  const { intent, ml, score, top } = detect(text, taught)
  if (!intent) {
    // sugestões: primeiro o palpite do modelo, depois a semelhança com os exemplos
    const fromMl = (top ?? []).filter(t => t.p > .08).map(t => t.label)
    const ranked = INTENTS.filter(i => !['oi', 'valeu'].includes(i.id)).map(i => ({ i, s: similar(i.exemplo + ' ' + i.label, text) + (fromMl.includes(i.id) ? 1 - fromMl.indexOf(i.id) * .2 : 0) })).sort((a, b) => b.s - a.s)
    return { acoes: [], naoEntendi: true, texto: 'Hmm, ainda não sei fazer isso 😅 Você quis dizer algum destes? Se escolher, eu aprendo essa frase.', sugestoes: ranked.slice(0, 6).map(r => ({ id: r.i.id, label: r.i.label })) }
  }
  return { ...intent.run({ d, text, n: norm(text), now }), intent: intent.id, ml, confianca: ml ? score : 1 }
}

/** Roda uma intenção escolhida (quando você ensina a Kai). */
export const runIntent = (id: string, d: Data, text: string, now = new Date()): KaiReply => {
  const i = INTENTS.find(x => x.id === id)!; return { ...i.run({ d, text, n: norm(text), now }), intent: id }
}

/*
 * Organizar um "despejo" de ideias (falado ou digitado).
 * Quebra em frases e, para cada uma, decide por regras:
 *  • "fiz / terminei / entreguei X"     → conclui a tarefa X (ou registra como feito)
 *  • "preciso / tenho que / lembrar X"  → nova tarefa (com data, se tiver)
 *  • "reunião / call ... amanhã 14h"    → novo evento
 *  • o resto                             → vai para a nota de ideias
 */
export interface Organized { acoes: Action[]; ideias: string[]; resumo: string }
const DONE_RE = /^(eu\s+)?(ja\s+)?(fiz|terminei|finalizei|conclui|acabei|entreguei|mandei|enviei|resolvi|revisei|atualizei|montei|publiquei)\b/
const TODO_RE = /^(eu\s+)?(preciso|tenho que|tenho de|devo|vou|lembrar de|lembrar|nao esquecer de|nao esquecer|falta|fazer|quero)\b/
const EVENT_RE = /\b(reuniao|call|meet|encontro|alinhamento|daily|consulta|apresentacao)\b/

function splitIdeas(text: string) {
  return text.replace(/\r/g, '').split(/(?:[.;?\n]+|!+(?=\s|$)|\s+(?:e depois|depois disso|alem disso|tambem|e tambem|ai depois)\s+)/i)
    .map(s => s.replace(/^[\s,\-•*]+|[\s,]+$/g, '').replace(/^(e|ah|tipo|entao|bom|ok)\s+/i, '').trim()).filter(s => s.length > 2)
}

export function organize(d: Data, text: string, now = new Date()): Organized {
  const acoes: Action[] = [], ideias: string[] = []
  let feitos = 0, tarefas = 0, eventos = 0
  for (const f0 of splitIdeas(text)) {
    const frase = f0.replace(/^(hoje|ontem|agora|de manh[aã]|[aà] tarde|mais cedo|j[aá])\s+/i, '')
    const n = norm(frase)
    if (DONE_RE.test(n)) {
      const rest = frase.replace(/^\s*(eu\s+)?(j[aá]\s+)?\S+\s*/i, '')
      const t = findTaskByText(d, rest), already = !t && findTaskByText(d, rest, false)
      if (t) acoes.push({ tipo: 'concluir', id: t.id }); else if (!already || already.status !== 'done') acoes.push({ tipo: 'registrar_feito', titulo: cap(rest || frase) })
      feitos++; continue
    }
    const p = parseQuick(clean(frase), d.projects, now)
    if (EVENT_RE.test(n) && p.start) {
      const inicio = p.start, fim = p.end ?? `${String(Math.min(23, +inicio.slice(0, 2) + 1)).padStart(2, '0')}:${inicio.slice(3)}`
      acoes.push({ tipo: 'criar_evento', titulo: cap(p.title || frase), data: p.date ?? today(now), inicio, fim }); eventos++; continue
    }
    if (TODO_RE.test(n) || p.date || p.priority) {
      const titulo = cap((p.title || frase).replace(/^(eu\s+)?(preciso|tenho que|tenho de|devo|vou|lembrar de|lembrar|n[aã]o esquecer de|n[aã]o esquecer|falta|fazer|quero)\s+/i, ''))
      acoes.push({ tipo: 'criar_tarefa', titulo, prazo: p.date, prioridade: p.priority, horas: p.estimate, projeto: P(d, p.projectId) }); tarefas++; continue
    }
    ideias.push(cap(frase))
  }
  if (ideias.length) acoes.push({ tipo: 'criar_nota', titulo: `Ideias · ${fmt(today(now))}`, conteudo: `# Ideias · ${fmt(today(now))}\n\n${ideias.map(i => `- ${i}`).join('\n')}` })
  const partes = [feitos && plural(feitos, 'coisa feita', 'coisas feitas'), tarefas && plural(tarefas, 'tarefa nova', 'tarefas novas'), eventos && plural(eventos, 'compromisso', 'compromissos'), ideias.length && plural(ideias.length, 'ideia guardada', 'ideias guardadas')].filter(Boolean)
  return { acoes, ideias, resumo: partes.length ? `Entendi ${partes.join(', ')}.` : 'Não achei nada para organizar.' }
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/*
 * Kai percebe rotinas: tarefas com o mesmo "jeitão" de título (sem números/datas),
 * feitas ou com prazo no mesmo dia da semana, pelo menos 2 vezes, e que ainda não repetem sozinhas.
 */
export interface RoutineHint { key: string; title: string; weekday: number; count: number; projectId?: string }
const stem = (t: string) => norm(t).replace(/\b\d+[/\-.]?\d*\b/g, '').replace(/\b(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)\w*\b/g, '').replace(/\s+/g, ' ').trim()
export function routineHints(d: Data, dismissed: string[] = []): RoutineHint[] {
  const groups = new Map<string, { title: string; days: number[]; projectId?: string; repeating: boolean }>()
  for (const t of d.tasks) {
    const k = stem(t.title); if (k.length < 4) continue
    const ref = t.doneAt ?? t.due; if (!ref) continue
    const g = groups.get(k) ?? { title: t.title.replace(/\s*\d+[/\-.]\d+([/\-.]\d+)?\s*/g, ' ').trim(), days: [], projectId: t.projectId, repeating: false }
    g.days.push(new Date(ref + 'T12:00').getDay()); if (t.repeat) g.repeating = true
    groups.set(k, g)
  }
  const out: RoutineHint[] = []
  for (const [k, g] of groups) {
    if (g.repeating || g.days.length < 2 || dismissed.includes(k)) continue
    const freq = new Map<number, number>(); g.days.forEach(x => freq.set(x, (freq.get(x) ?? 0) + 1))
    const [weekday, count] = [...freq].sort((a, b) => b[1] - a[1])[0]
    if (count >= 2) out.push({ key: k, title: g.title, weekday, count, projectId: g.projectId })
  }
  return out.sort((a, b) => b.count - a.count).slice(0, 3)
}
