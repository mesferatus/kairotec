/*
 * O que o cérebro grande recebe em cada pergunta.
 *
 * Um modelo pequeno (2B) que roda no aparelho não "treina" com os seus dados: ele só sabe o que está escrito no pedido.
 * E ele é ruim de conta, de data e de achar uma linha no meio de uma lista grande. Então o app faz essa parte:
 *  • as contas já vão prontas (atrasada há N dias, horários livres, totais por projeto, 15% de 18 mil…);
 *  • vai só o que tem a ver com a pergunta, e o que não existe nos dados é dito com todas as letras (para ele não inventar);
 *  • tarefas e eventos ganham apelidos curtos (T1, E2) que o modelo consegue copiar sem errar;
 *  • perguntas sobre o app levam junto os textos da Central de ajuda.
 */
import type { CalEvent, Data, Task } from './types'
import { addDays, daysBetween, fmt, iso, pad, parse, toMin, WD } from './date'
import { eventsOn } from './recur'
import { feriadosDoAno } from './feriados'
import { freeSlots } from './plano'
import { estimateBias } from './projetos'
import { keywordSearch, type Chunk } from './rag'
import { AJUDA } from './ajuda'
import { termosEm } from './glossario'
import { parseQuick } from './parse'

/** apelido (T1, E2) → id de verdade */
export type Refs = Record<string, string>
export interface Contexto { texto: string; refs: Refs; usou: string[] }

const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
/** palavras comuns em pedidos: não servem para achar uma tarefa ou reunião */
const COMUNS = new Set(('a o as os de da do das dos e em no na nos nas um uma uns umas pra para por pro com sem que se sua seu suas seus eu voce como qual quais quando onde foi ser ter tem tenho mais menos muito meu minha meus minhas ' +
  'nao sim esta estao estou isso esse essa este ela ele elas eles dela dele hoje amanha ontem semana mes dia dias hora horas agora depois antes manha tarde noite segunda terca quarta quinta sexta sabado domingo proximo proxima ' +
  'tarefa tarefas entrega entregas reuniao reunioes evento eventos compromisso agenda projeto projetos nota notas prazo prazos lembrete lembretes meta metas habito habitos quem quanto quantas quantos porque sobre ' +
  'preciso quero pode poderia consegue consigo fazer faz faca feito deixa deixe coloca coloque marca marque cria crie muda mude passa passe joga adia bloqueia desmarca cancela apaga lembra lembre escreve escreva mensagem mail email ' +
  'ajuda ajudar preciso acha devia primeiro passos menores quebra prioridade alta media baixa urgente anotado anota mandei terminei app kairotec kai favor alguma algum tudo todas todos ainda ja aqui la ate vou vai dar conta falta falar falo').split(' '))
export const palavrasChave = (s: string) => [...new Set(fold(s).split(/[^a-z0-9]+/).filter(w => w.length > 2 && !COMUNS.has(w) && !/^\d+h?$/.test(w)))]
const casa = (w: string, ws: string[]) => ws.some(x => x === w || (w.length > 4 && x.length > 4 && x.slice(0, 5) === w.slice(0, 5)))
/** quanto um texto tem a ver com a pergunta (0 = nada; 1 = todas as palavras do texto) */
export const relevancia = (qs: string[], texto: string) => { const ws = fold(texto).split(/[^a-z0-9]+/).filter(w => w.length > 2); return qs.filter(q => casa(q, ws)).length }

const PRIO = { alta: 0, media: 1, baixa: 2 } as const
const STATUS = { backlog: 'no backlog', todo: 'a fazer', doing: 'em andamento', review: 'em revisão', done: 'concluída' } as const
const DIA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
const plural = (n: number, s: string, p = s + 's') => `${n} ${n === 1 ? s : p}`
const hm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
const diaCurto = (ds: string) => `${DIA[parse(ds).getDay()]}, ${fmt(ds)}`
function nomeDoDia(ds: string, hoje: string) {
  const n = daysBetween(hoje, ds)
  return n === 0 ? `HOJE (${diaCurto(ds)})` : n === 1 ? `AMANHÃ (${diaCurto(ds)})` : n === -1 ? `ONTEM (${diaCurto(ds)})` : diaCurto(ds)
}

/** "minha chefe é a Paula" → "sua chefe é a Paula": ele copia a frase, então ela já vai do jeito de falar com a pessoa. */
const paraVoce = (f: string) => f.replace(/\bminha(s?)\b/gi, 'sua$1').replace(/\bmeu(s?)\b/gi, 'seu$1').replace(/\beu sou\b/gi, 'você é').replace(/\beu\b/gi, 'você')
/** Contas simples que o modelo erra: "15% de 18 mil", "1.250 x 12". */
export function contaPronta(q: string): string | null {
  const num = (s: string, mil?: string) => { const v = Number(/,/.test(s) ? s.replace(/\./g, '').replace(',', '.') : /^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '') : s); return mil ? v * (/^milh/i.test(mil) ? 1e6 : 1e3) : v }
  const N = '(\\d[\\d.,]*\\d|\\d)(?:\\s*(milh(?:ão|ao|ões|oes)|mil)\\b)?'
  const f = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 2 })
  let m = q.match(new RegExp(`${N}\\s*%\\s*(?:de|do|da)\\s*(?:r\\$\\s*)?${N}`, 'i'))
  if (m) { const a = num(m[1], m[2]), b = num(m[3], m[4]); return Number.isFinite(a * b) ? `${f(a)}% de ${f(b)} = ${f(a / 100 * b)}` : null }
  m = q.match(new RegExp(`${N}\\s*(x|\\*|vezes|\\+|mais|-|menos|÷|dividido por)\\s*${N}(?!\\s*[/-]\\s*\\d)`, 'i'))
  if (!m || /\d\/\d|\d-\d{2}-/.test(q)) return null
  const a = num(m[1], m[2]), b = num(m[4], m[5]), op = m[3].toLowerCase()
  const [r, s] = /x|\*|vezes/.test(op) ? [a * b, '×'] : /\+|mais/.test(op) ? [a + b, '+'] : /÷|div/.test(op) ? [a / b, '÷'] : [a - b, '−']
  return Number.isFinite(r) ? `${f(a)} ${s} ${f(b)} = ${f(r)}` : null
}

/** Dúvida de uso que a Central de ajuda responde inteira: sai na hora, com o texto certo, mesmo sem o cérebro. */
export function respostaDaAjuda(q: string): string | null {
  if (!/^\s*(kai,?\s+)?(como|onde|aonde|em que lugar|d[aá] (pra|para)|tem|posso|consigo|existe|(o )?app|(os )?meus dados)(?!\p{L})/iu.test(q) || /^\s*(kai,?\s+)?(como|onde) (est|t[aá]\b|estou|vai|v[aã]o|foi|and|ficou)/i.test(q)) return null
  const ws = [...new Set(fold(q).split(/[^a-z0-9]+/).filter(w => w.length > 2 && !COMUNS.has(w)))].filter(w => !/^(como|onde|ver|vejo|mexo|acho|dar?|numa?|existe|jeito|coloco|boto|toda|faco|ativo|ligo|uso|mudo|abro|fica|ficam|encontro|passo|trago|tem|algum|alguma)$/.test(w))
  if (!ws.length) return null
  const partes = (t: string) => fold(t).split(/[^a-z0-9]+/)
  const r = ajudaPara(q, 3).find(a => { const alvo = partes(`${a.t} ${a.r} ${a.g} ${a.k ?? ''}`)
    return ws.filter(w => casa(w, alvo)).length / ws.length >= .66 && (ws.length > 1 || casa(ws[0], partes(`${a.t} ${a.k ?? ''}`))) })
  return r ? `**${r.t}**\n\n${r.r}` : null
}
/** "o que tenho com a Rodovale?", "tenho alguma reunião com o João?": procura em tudo e lista, sem depender do modelo. */
export function respostaCitacao(d: Data, q: string, now = new Date()): string | null {
  // "a Rodovale me deve alguma coisa?" é o mesmo que "o que tenho com a Rodovale?"
  q = q.trim().replace(/^(?:kai,?\s+)?(?:[oa]\s+)?(\p{L}[\p{L} ]{2,30}?)\s+(?:ainda\s+)?(?:est[áa]\s+)?me\s+dev\p{L}+(?:\s+(?:alguma coisa|algo|nada))?\s*\??$/iu, 'o que tenho com $1')
  const m = q.trim().match(/^(?:kai,?\s+)?(?:o ?que|quais|que|tem|tenho|existe|h[aá]|mostr[ae]|me mostr[ae]|cad[eê])\b(.*?)\b(?:com|sobre|d[oae]s?|envolvendo|relacionad[ao]s? (?:a|ao|com))\s+(?:[oa]s?\s+)?(.{3,40}?)(?:\s+(?:hoje|amanh[ãa]|(?:ess[ae]|nest[ae]|est[ae]|na|no) (?:semana|m[eê]s)|agora|marcad[ao]s?|aberta?s?|pendentes?))*\s*[?.!]*$/iu)
  if (!m || !/\b(ten[hn]o|tem|existe|h[aá]|mostr[ae]|cad[eê]|marcad[ao]|pendente|reuni\w*|tarefas?|algo|alguma?)\b/iu.test(q) || /\b(fal(ta|tam)|decid\w*|acha|fazer|fa[çc]o|diz|signific\w*|melhor|risco|atras\w*|semana|dia|meta|projeto|hor[aá]rios?|horas?|onde|quando|quem|quant\w*)\b/iu.test(m[1] + ' ' + m[2])) return null
  const ws = palavrasChave(m[2]); if (!ws.length || ws.length > 3) return null
  const bate = (t: string) => relevancia(ws, t) === ws.length, hoje = iso(now), k = fold(m[1])
  const soEv = /reuni|compromisso|evento|call/.test(k), soT = /tarefa|entrega/.test(k)
  const ts = soEv ? [] : d.tasks.filter(t => t.status !== 'done' && bate(`${t.title} ${t.notes ?? ''} ${t.resp ?? ''} ${t.esperando?.quem ?? ''}`)).slice(0, 10)
  const vistos = new Set<string>()
  const es = soT ? [] : Array.from({ length: 60 }, (_, i) => iso(addDays(now, i))).flatMap(ds => eventsOn(d.events, ds).filter(e => bate(e.title) && !vistos.has(e.id) && vistos.add(e.id)).map(e => ({ e, ds }))).slice(0, 8)
  const ns = soEv || soT ? [] : d.notes.filter(n => !n.trashed && !n.privada && !n.locked && !n.cofre && bate(n.title + ' ' + n.body)).slice(0, 5)
  if (!ts.length && !es.length && !ns.length) return `Não achei nada com **${m[2].trim()}** ${soEv ? 'na sua agenda dos próximos 60 dias' : soT ? 'nas suas tarefas abertas' : 'nas tarefas, na agenda nem nas notas'}.`
  const dia = (ds: string) => nomeDoDia(ds, hoje).replace(/^(HOJE|AMANHÃ|ONTEM)/, x => x.toLowerCase())
  return [es.length && `**Agenda**\n${es.map(x => `- ${x.e.title}: ${dia(x.ds)}, às ${x.e.start}`).join('\n')}`,
    ts.length && `**Tarefas**\n${ts.map(t => `- ${t.title}${t.due ? `: ${t.due < hoje ? `atrasada, era ${dia(t.due)}` : dia(t.due)}` : ''}`).join('\n')}`,
    ns.length && `**Notas**\n${ns.map(n => `- ${n.title}`).join('\n')}`].filter(Boolean).join('\n\n')
}
/** Perguntas sobre o próprio app: os textos da Central de ajuda que respondem. */
export function ajudaPara(q: string, k = 3): typeof AJUDA {
  const sobreApp = /\b(como|onde|aonde|d[aá] (pra|para)|tem (como|jeito)|posso|consigo|consegue|existe|serve|funciona|app|kairotec|ajustes|configura\w*|bot[aã]o|tela|atalho|widget\w*|backup|tema|caderno|sincroniz\w*|meus dados|privacidade|nuvem|trello|excel|importar)\b/i.test(q)
  if (!sobreApp) return []
  const base: Chunk[] = AJUDA.map((a, i) => ({ id: String(i), noteId: '', title: a.t, text: `${a.r} ${a.g} ${a.k ?? ''}` }))
  const hs = keywordSearch(base, q, k)
  return hs.filter(h => h.score > 2 && h.score > hs[0].score * .45).map(h => AJUDA[+h.id])
}

function linhaTarefa(d: Data, t: Task, ref: string, hoje: string, detalhes: boolean): string {
  const p = d.projects.find(x => x.id === t.projectId)?.name
  const n = t.due ? daysBetween(hoje, t.due) : 0
  const prazo = t.status === 'done' ? `concluída em ${fmt(t.doneAt)}`
    : !t.due ? 'sem prazo' : n < 0 ? `ATRASADA há ${plural(-n, 'dia')} (era ${diaCurto(t.due)})` : n === 0 ? 'vence HOJE' : n === 1 ? 'vence AMANHÃ' : `vence ${diaCurto(t.due)} (em ${n} dias)`
  const partes = [prazo + (t.prazoHora && t.status !== 'done' ? ` às ${t.prazoHora}` : ''), `prioridade ${t.priority === 'media' ? 'média' : t.priority}`, p && `projeto ${p}`, t.status !== 'done' && STATUS[t.status], t.estimate && `leva ~${t.estimate}h`,
    t.resp && `responsável: ${t.resp}`, t.esperando && `esperando resposta de ${t.esperando.quem} há ${plural(Math.max(0, daysBetween(t.esperando.desde.slice(0, 10), hoje)), 'dia')}`, (t.adiamentos ?? 0) >= 3 && `já adiada ${t.adiamentos}x`]
  let s = `${ref} "${t.title}": ${partes.filter(Boolean).join(', ')}`
  if (detalhes) {
    const feitos = (t.checklist ?? []).filter(c => c.done), faltam = (t.checklist ?? []).filter(c => !c.done)
    const obs = t.notes?.trim().replace(/\s+/g, ' ').slice(0, 300)
    if (faltam.length || obs) s += `\n   situação: ${[faltam.length && `no checklist ainda falta ${faltam.slice(0, 10).map(c => `"${c.text}"`).join(', ')}`, obs && `ela anotou "${obs}"`].filter(Boolean).join('; e ')}`
    if (feitos.length) s += `\n   já feito: ${feitos.slice(0, 6).map(c => c.text).join('; ')}`
    const c = t.comentarios?.[t.comentarios.length - 1]; if (c) s += `\n   último comentário: ${c.texto.replace(/\s+/g, ' ').slice(0, 160)}`
  }
  return '- ' + s
}

/**
 * Monta o contexto para uma pergunta. `enxuto` = só o essencial (quando vai um arquivo junto, para sobrar espaço).
 * `anteriores` são as últimas falas da pessoa: "e na sexta?" continua sabendo do que se fala.
 */
export function contextoPara(d: Data, pergunta: string, now = new Date(), o: { enxuto?: boolean; anteriores?: string[]; /** quantas tarefas no máximo */ tarefas?: number; /** trechos das notas achados para a pergunta */ trechos?: { title: string; text: string }[] } = {}): Contexto {
  const hoje = iso(now), agoraMin = now.getHours() * 60 + now.getMinutes(), q = fold(pergunta)
  const qs = palavrasChave(pergunta), qsAntes = palavrasChave((o.anteriores ?? []).slice(-1).join(' ')).filter(w => !qs.includes(w))
  const refs: Refs = {}, usou: string[] = [], out: string[] = []
  const nota = (texto: string) => relevancia(qs, texto) * 10 + (qs.length < 2 ? relevancia(qsAntes, texto) * 6 : 0)
  const s = d.settings

  // ---- agora e calendário ----
  out.push(`AGORA: ${DIA[now.getDay()]}, ${fmt(hoje)}/${now.getFullYear()}, ${hm(agoraMin)}.${s.userName ? ` Você fala com ${s.userName}.` : ''}`)
  out.push(`CALENDÁRIO: ${Array.from({ length: 15 }, (_, i) => { const x = addDays(now, i), ds = iso(x); return `${i === 0 ? 'hoje ' : i === 1 ? 'amanhã ' : ''}${WD[x.getDay()].toLowerCase()}=${ds}` }).join(', ')}.`)
  const dito = parseQuick(pergunta.replace(/[?.,;!]/g, ' '), d.projects, now).date
  const traducao = /\btradu[zc]\w*|\b(em|pr[ao]|para( o)?) (ingles|alemao|espanhol|frances|italiano)\b/.test(q)
  const soTexto = traducao || /^(kai,? )?(por favor,? )?(corrig|corrija|reescrev|melhora (o|esse|este) texto)/.test(q.trim())
  if (dito && !soTexto) out.push(`Data citada no pedido: ${dito} (${DIA[parse(dito).getDay()]}).`)
  const conta = contaPronta(pergunta); if (conta) out.push(`CONTA JÁ FEITA (use este resultado): ${conta}`)
  if ((s.kaiFatos ?? []).length) {
    const fs = [...s.kaiFatos!].map((f, i) => ({ f, n: relevancia(qs, f) * 100 + i })).sort((a, b) => b.n - a.n).slice(0, 12).map(x => x.f)
    out.push(`O QUE ELA PEDIU PARA LEMBRAR (já escrito para você falar com ela):\n${fs.map(f => '- ' + paraVoce(f).slice(0, 160)).join('\n')}`); usou.push(plural(fs.length, 'coisa que você pediu para lembrar', 'coisas que você pediu para lembrar'))
  }
  if (o.enxuto) return { texto: out.join('\n\n'), refs, usou }

  // pessoas citadas nas memórias valem como busca: "minha chefe" → Paula
  const daMemoria = (s.kaiFatos ?? []).filter(f => relevancia(qs, f)).flatMap(f => (f.match(/\p{Lu}[\p{L}]{2,}/gu) ?? []).map(fold))
  const pesar = (texto: string) => nota(texto) + relevancia(daMemoria, texto) * 8

  // ---- tarefas ----
  const proj = (id?: string) => d.projects.find(p => p.id === id)
  const citados = d.projects.filter(p => { const ws = palavrasChave(p.name); return ws.length && ws.filter(w => casa(w, qs)).length >= Math.min(2, ws.length) })
  const abertas = d.tasks.filter(t => t.status !== 'done' && !proj(t.projectId)?.arquivado)
  const atrasadas = abertas.filter(t => t.due && t.due < hoje)
  const espera = /\b(esper\w*|aguard\w*|cobra\w*|retorno|depend\w*|me dev(e|em)|devendo)\b/.test(q)
  const peso = (t: Task) => pesar(`${t.title} ${t.resp ?? ''} ${t.esperando?.quem ?? ''} ${(t.tags ?? []).join(' ')}`) * 10 + (citados.some(p => p.id === t.projectId) ? 60 : 0) + (espera && t.esperando ? 80 : 0)
  const urgencia = (t: Task) => (t.due ? Math.max(-20, Math.min(30, daysBetween(hoje, t.due))) : 40) + PRIO[t.priority] * 3 - (t.estrela ? 5 : 0)
  const ordem = abertas.map(t => ({ t, p: peso(t) })).sort((a, b) => b.p - a.p || urgencia(a.t) - urgencia(b.t))
  const vao = ordem.slice(0, o.tarefas ?? 14).sort((a, b) => urgencia(a.t) - urgencia(b.t)), melhor = Math.max(0, ...ordem.map(x => x.p))
  // pergunta sobre o app ou sobre o mundo, sem nada seu no meio: as listas só atrapalhariam (e demorariam a ler)
  const aj = ajudaPara(pergunta)
  const lingua = q.match(/\b(ingles|alemao|espanhol|frances|italiano|portugues)\b/)?.[1]
  const doMundo = /^(kai,? )?(o ?que (e|sao|significa|quer dizer)\b|me explic|explic|qual (e )?a diferenca|quanto (e|da)\b|como se (diz|escreve|calcula)|quem (foi|inventou|descobriu)|formula|(me )?(da|de|sugere|sugira|tem|quero)\b.*\b(ideias?|dicas?|sugest\w+)\b)/.test(q.trim())
  const semListas = soTexto || !melhor && !dito && (aj.length > 0 && /^\s*(kai,? )?(como (eu |se |que )?(fac|coloc|uso|usa|mud|ativ|lig|cri|apag|troc|abr|instal|export|import|proteg|vej|configur|pass)|da (pra|para)|tem (como|jeito)|consigo|posso)/.test(q) || doMundo || !!conta)
  const ref = (l: string, id: string) => { const n = `${l}${Object.keys(refs).filter(k => k[0] === l).length + 1}`; refs[n] = id; return n }
  const iniSemana = iso(addDays(now, -((now.getDay() - s.weekStart + 7) % 7)))
  const feitas = d.tasks.filter(t => t.status === 'done' && t.doneAt)
  const feitasSemana = feitas.filter(t => t.doneAt!.slice(0, 10) >= iniSemana)
  const bias = estimateBias(d)
  const iniListas = out.length
  out.push(`RESUMO: ${plural(abertas.length, 'tarefa aberta', 'tarefas abertas')}, ${plural(atrasadas.length, 'atrasada')}, ${plural(abertas.filter(t => t.due === hoje).length, 'vence hoje', 'vencem hoje')}, ${plural(feitasSemana.length, 'concluída')} nesta semana.${bias ? ` Ela costuma levar ${bias.toFixed(1)}x o tempo estimado.` : ''}`)
  const longa = [...abertas].filter(t => t.estimate).sort((a, b) => b.estimate! - a.estimate!)[0]
  if (longa && /\b(demorad\w*|long[ao]s?|trabalhos\w*|horas de trabalho|maior|rapid\w*|curt[ao]s?|menor)\b/.test(q)) { const c = abertas.filter(t => t.estimate).sort((a, b) => a.estimate! - b.estimate!)[0]; out.push(`DURAÇÃO: a mais demorada é "${longa.title}" (~${longa.estimate}h); a mais rápida é "${c.title}" (~${c.estimate}h); todas somam ~${Math.round(abertas.reduce((x, t) => x + (t.estimate ?? 0), 0) * 10) / 10}h.`) }
  out.push(`TAREFAS ABERTAS${abertas.length > vao.length ? ` (${vao.length} de ${abertas.length}, as mais importantes para este pedido)` : ''}:\n${vao.map(x => linhaTarefa(d, x.t, ref('T', x.t.id), hoje, false)).join('\n') || '(nenhuma)'}`)
  usou.push(plural(vao.length, 'tarefa aberta', 'tarefas abertas'))
  const falaFeitas = /\b(terminei|conclu\w*|fiz|feit[ao]s?|entreguei|fechei|finaliz\w*|resumo|relatorio|balanco|semana|produ\w*|rendi\w*)\b/.test(q)
  const feitasCitadas = feitas.filter(t => pesar(t.title) >= 20 || (relevancia(qs, t.title) > 0 && qs.length === 1))
  const mostrarFeitas = [...new Set([...(falaFeitas ? [...feitasSemana, ...feitas.filter(t => t.doneAt! >= iso(addDays(now, -7)))] : []), ...feitasCitadas])].sort((a, b) => b.doneAt!.localeCompare(a.doneAt!)).slice(0, 12)
  if (mostrarFeitas.length) out.push(`JÁ CONCLUÍDAS:\n${mostrarFeitas.map(t => `- "${t.title}": concluída ${nomeDoDia(t.doneAt!.slice(0, 10), hoje)}`).join('\n')}`)
  else if (falaFeitas) out.push('JÁ CONCLUÍDAS nos últimos 7 dias: nenhuma.')

  // ---- agenda: uma linha por compromisso, cada uma com a sua data (em linhas juntas o modelo trocava os dias) ----
  const foco: string[] = [] // o que mais tem a ver com a pergunta: vai por último, colado nela
  const linhaEvento = (e: CalEvent, ds: string) => { const p = proj(e.projectId)?.name, r = Object.keys(refs).find(k => k[0] === 'E' && refs[k] === e.id) ?? ref('E', e.id)
    return `${r} "${e.title}": ${nomeDoDia(ds, hoje)}, das ${e.start} às ${e.end}${e.location ? `, local: ${e.location}` : ''}${p ? `, projeto ${p}` : ''}${ds < hoje || (ds === hoje && e.end <= hm(agoraMin)) ? ' (já passou)' : ds === hoje && e.start <= hm(agoraMin) ? ' (acontecendo agora)' : ''}` }
  const dias = [...new Set([...Array.from({ length: 8 }, (_, i) => iso(addDays(now, i))), ...(dito && dito >= hoje ? [dito] : [])])].sort()
  const fixos = d.events.filter(e => e.repeat === 'diaria' && dias.some(ds => eventsOn([e], ds).length))
  const agenda = dias.flatMap(ds => eventsOn(d.events, ds).filter(e => e.repeat !== 'diaria').sort((x, y) => x.start.localeCompare(y.start)).map(e => ({ e, ds })))
  out.push(`AGENDA (próximos 7 dias):\n${[...agenda.slice(0, 24).map(x => '- ' + linhaEvento(x.e, x.ds)), ...fixos.slice(0, 6).map(e => `- ${ref('E', e.id)} "${e.title}": todo dia útil, das ${e.start} às ${e.end}`)].join('\n') || '(vazia)'}`)
  usou.push(plural(agenda.length + fixos.length, 'compromisso') + ' da agenda')
  const diasLivres = [...new Set([hoje, iso(addDays(now, 1)), ...(dito && dito >= hoje ? [dito] : [])])].filter(ds => parse(ds).getDay() % 6 !== 0)
  if (diasLivres.length) out.push(`HORÁRIOS LIVRES (dias úteis, 9h às 18h, sem o almoço): ${diasLivres.map(ds => `${nomeDoDia(ds, hoje)}: ${freeSlots(d, ds, ds === hoje ? agoraMin : 0).map(([x, y]) => `${hm(x)} às ${hm(y)}`).join(', ') || 'nenhum'}`).join('; ')}.`)
  const feriado = dias.map(ds => ({ ds, n: feriadosDoAno(+ds.slice(0, 4))[ds] })).filter(x => x.n)
  if (feriado.length) out.push(`FERIADOS: ${feriado.map(x => `${diaCurto(x.ds)} ${x.n}`).join('; ')}.`)
  const maxEv = Math.max(0, ...agenda.map(x => pesar(x.e.title)))
  if (maxEv) foco.push(...agenda.filter(x => pesar(x.e.title) >= maxEv * .6).slice(0, 4).map(x => 'Compromisso ' + linhaEvento(x.e, x.ds)))
  // reuniões citadas pelo nome que estão mais longe (ou já passaram)
  const longe = qs.length ? Array.from({ length: 75 }, (_, i) => i < 15 ? -15 + i : i - 7).flatMap(i => { const ds = iso(addDays(now, i)); return dias.includes(ds) ? [] : eventsOn(d.events, ds).filter(e => !e.repeat && pesar(e.title) >= 10).map(e => ({ e, ds })) }).slice(0, 6) : []
  if (longe.length) out.push(`OUTROS COMPROMISSOS LIGADOS AO PEDIDO:\n${longe.map(x => '- ' + linhaEvento(x.e, x.ds)).join('\n')}`)

  // ---- projetos, lembretes, metas, indicadores, hábitos ----
  const ps = d.projects.filter(p => !p.arquivado)
  if (ps.length) out.push(`PROJETOS: ${ps.slice(0, 12).map(p => { const a = abertas.filter(t => t.projectId === p.id), l = a.filter(t => t.due && t.due < hoje).length
    const marcos = citados.includes(p) || qs.length === 0 ? (p.milestones ?? []).filter(m => !m.done).slice(0, 4).map(m => `marco "${m.title}"${m.date ? ` em ${fmt(m.date)}` : ''}`).join(', ') : ''
    return `${p.name} (${plural(a.length, 'aberta')}${l ? `, ${plural(l, 'atrasada')}` : ''}${marcos ? `, ${marcos}` : ''}${citados.includes(p) && p.desc ? `, ${p.desc.slice(0, 160)}` : ''})` }).join('; ')}.`)
  const lem = (d.lembretes ?? []).filter(l => !l.done && !l.lugar && l.at >= now.toISOString()).sort((a, b) => a.at.localeCompare(b.at)).slice(0, /lembr|avis/.test(q) ? 12 : 4)
  if (lem.length) out.push(`LEMBRETES MARCADOS: ${lem.map(l => { const x = new Date(l.at); return `"${l.texto}" ${nomeDoDia(iso(x), hoje)} às ${hm(x.getHours() * 60 + x.getMinutes())}` }).join('; ')}.`)
  else if (/lembrete/.test(q)) out.push('LEMBRETES MARCADOS: nenhum.')
  const metas = (d.metas ?? []).filter(m => !m.done)
  if (metas.length && (/\b(metas?|objetiv\w*|progresso)\b/.test(q) || metas.some(m => pesar(m.title)))) out.push(`METAS: ${metas.slice(0, 8).map(m => `"${m.title}"${m.alvo ? `: ${m.feito ?? 0} de ${m.alvo} (faltam ${Math.max(0, m.alvo - (m.feito ?? 0))})` : ''}${m.due ? `, até ${nomeDoDia(m.due, hoje)}` : ''}`).join('; ')}.`)
  const kpis = (d.kpis ?? []).filter(k => k.pontos.length && (/\b(indicador\w*|kpis?|numeros)\b/.test(q) || relevancia(qs, k.nome)))
  if (kpis.length) out.push(`INDICADORES: ${kpis.slice(0, 6).map(k => { const xs = [...k.pontos].sort((a, b) => a.date.localeCompare(b.date)), u = k.unidade ?? '', a = xs[xs.length - 1], b = xs[xs.length - 2]
    const dif = k.meta === undefined ? '' : ` (meta ${k.meta}${u}: ${a.v === k.meta ? 'na meta' : `${Math.round(Math.abs(a.v - k.meta) * 100) / 100} ${a.v > k.meta ? 'acima' : 'abaixo'} da meta`})`
    return `${k.nome}: ${a.v}${u} em ${fmt(a.date)}${dif}${b ? `, antes era ${b.v}${u}` : ''}` }).join('; ')}.`)
  const hab = (d.habitos ?? []).filter(h => !h.archived)
  if (hab.length && (/\b(habitos?|rotina|sequencia)\b/.test(q) || hab.some(h => pesar(h.name)))) out.push(`HÁBITOS: ${hab.slice(0, 8).map(h => `${h.name} (${h.days.includes(hoje) ? 'feito hoje' : 'ainda não feito hoje'}, ${plural(h.days.filter(x => x > iso(addDays(now, -7))).length, 'vez', 'vezes')} nos últimos 7 dias)`).join('; ')}.`)
  if ((s.kaiMemorias ?? []).length) { const ms = s.kaiMemorias!.slice(-4); out.push(`CONVERSAS ANTERIORES (resumo):\n${ms.map(m => '- ' + m.slice(0, 220)).join('\n')}`); usou.push(`resumo de ${plural(ms.length, 'conversa anterior', 'conversas anteriores')}`) }

  // ---- como o app funciona ----
  const poeAjuda = () => { if (!aj.length) return; out.push(`COMO FUNCIONA NO APP (a resposta certa sobre o app está aqui):\n${aj.map(a => `- ${a.t}: ${a.r}`).join('\n')}`); usou.push('a Central de ajuda') }
  if (semListas) { out.splice(iniListas); usou.length = 0; if ((s.kaiFatos ?? []).length) usou.push('o que você pediu para lembrar'); for (const k of Object.keys(refs)) delete refs[k]; if (soTexto && !traducao) out.push('PEDIDO DE CORREÇÃO: reescreva a frase dela em português correto, com o mesmo sentido. Escreva só a frase corrigida, sem lista e sem comentar.'); else if (!doMundo && !conta) poeAjuda(); else out.push('Pergunta de conhecimento geral: responda só isso, sem falar do app nem das tarefas.'); if (traducao) { const l = lingua ? { ingles: 'inglês', alemao: 'alemão', frances: 'francês', portugues: 'português' }[lingua] ?? lingua : ''; out.push(`PEDIDO DE TRADUÇÃO: a frase dela tem de sair ${l ? `em ${l}${l === 'português' ? '' : ', nenhuma palavra em português'}` : 'na língua pedida'}. Escreva só a tradução, sem repetir a frase original.`) } return { texto: out.join('\n\n'), refs, usou } }

  // ---- o que NÃO existe nos dados: dizer evita invenção ----
  const nomes = [...new Set((pergunta.replace(/^\s*\S+/, '').match(/(?<![.!?]\s)\b\p{Lu}[\p{L}]{2,}/gu) ?? []))].filter(n => !COMUNS.has(fold(n)))
  const tudo = fold([...d.tasks.map(t => `${t.title} ${t.notes ?? ''} ${t.resp ?? ''} ${t.esperando?.quem ?? ''}`), ...d.events.map(e => e.title), ...d.notes.filter(n => !n.trashed && !n.privada && !n.locked).map(n => n.title + ' ' + n.body), ...d.projects.map(p => p.name), ...(s.kaiFatos ?? []), ...(d.lembretes ?? []).map(l => l.texto), ...(d.kpis ?? []).map(k => k.nome), ...(d.metas ?? []).map(m => m.title), ...aj.map(a => a.t + a.r)].join(' '))
  const fora = nomes.filter(n => !tudo.includes(fold(n)))

  // ---- por último, o que mais tem a ver com a pergunta ----
  const daMem = (s.kaiFatos ?? []).filter(f => relevancia(qs, f)).slice(0, 3).map(paraVoce)
  const tar = vao.filter(x => x.p >= 60 && x.p >= melhor * .6).slice(0, 4).map(x => 'Tarefa ' + linhaTarefa(d, x.t, Object.keys(refs).find(k => refs[k] === x.t.id)!, hoje, true).slice(2))
  const cit = citados.map(p => `Projeto ${p.name}: ${plural(abertas.filter(t => t.projectId === p.id).length, 'tarefa aberta', 'tarefas abertas')}`)
  // a frase da nota que responde: num trecho de 600 letras o modelo se perdia
  const frases = (o.trechos ?? []).flatMap(h => h.text.split(/(?<=[.!?;])\s+|\n+/).map(f => ({ h, f: f.trim(), n: relevancia(qs, f) + Math.min(1, relevancia(qs, h.title)) * .5 }))).filter(x => x.f.length > 8 && x.n >= 1).sort((a, b) => b.n - a.n)
  const daNota = frases.filter(x => x.n >= frases[0].n * .75).slice(0, 3)
  const maisQue = (texto: string) => relevancia(qs, texto) >= Math.floor(frases[0]?.n ?? 0) // se a nota fala mais do assunto, ela vem sozinha
  const tudoFoco = [...daMem, ...cit, ...[...tar, ...foco].filter(maisQue), ...daNota.map(x => `Nota "${x.h.title}": ${x.f.slice(0, 260)}`)]
  if (tudoFoco.length) out.push(`O QUE MAIS TEM A VER COM A PERGUNTA:\n${tudoFoco.map(x => '- ' + x).join('\n')}`)
  // ---- por onde começar: a ordem é conta do app, o modelo só explica ----
  if (/\b(primeiro|priori\w*|comec\w*|sobrecarreg\w*|perdid\w*|cansad\w*|ansios\w*|estress\w*|organiz\w*|foc(o|ar)|importante|urgente|dev(o|ia|eria)|esperar|adiar)\b/.test(q) && abertas.length) {
    const nota3 = (t: Task) => { const n = t.due ? daysBetween(hoje, t.due) : 99; return (n < 0 ? 0 : n === 0 ? 1 : n === 1 ? 6 : 8 + n) + PRIO[t.priority] * 3 + (t.status === 'backlog' ? 10 : 0) }
    const fila = [...abertas].sort((a, b) => nota3(a) - nota3(b)), cedo = fila.slice(0, 3), tarde = fila.slice(3).filter(t => !t.due || daysBetween(hoje, t.due) > 2).slice(-3)
    const porque = (t: Task) => { const n = t.due ? daysBetween(hoje, t.due) : undefined; return [n === undefined ? '' : n < 0 ? `está atrasada há ${plural(-n, 'dia')}` : n === 0 ? 'vence hoje' : n === 1 ? 'vence amanhã' : `vence ${diaCurto(t.due!)}`, t.priority === 'alta' ? 'prioridade alta' : '', t.esperando ? `falta ${t.esperando.quem} responder: vale cobrar` : ''].filter(Boolean).join(', ') || 'está aberta' }
    out.push(`ORDEM SUGERIDA (já calculada; comece pelo item 1 e siga esta ordem):\n${cedo.map((t, i) => `${i + 1}. "${t.title}": ${porque(t)}`).join('\n')}${tarde.length ? `\nPode esperar: ${tarde.map(t => `"${t.title}"`).join(', ')}.` : ''}`)
  }
  // "dá tempo de…?": a conta é do app
  if (/\b(da|vai dar|tenho|sobra) tempo\b/.test(q)) {
    const limite = agenda.find(x => pesar(x.e.title) > 0 && (x.ds > hoje || x.e.start > hm(agoraMin))) ?? (/\breuniao|call|compromisso\b/.test(q) ? agenda.find(x => x.ds > hoje || x.e.start > hm(agoraMin)) : undefined)
    const t = vao.filter(x => x.p >= 60 && x.t.estimate).sort((a, b) => b.p - a.p)[0]?.t, dia = limite?.ds ?? dito ?? hoje
    const livre = Array.from({ length: Math.max(1, daysBetween(hoje, dia) + 1) }, (_, i) => iso(addDays(now, i))).filter(ds => parse(ds).getDay() % 6 !== 0)
      .flatMap(ds => freeSlots(d, ds, ds === hoje ? agoraMin : 0).map(([a, b]) => Math.max(0, Math.min(b, limite && ds === limite.ds ? toMin(limite.e.start) : b) - a))).reduce((a, b) => a + b, 0)
    const h = (m: number) => `${Math.floor(m / 60)}h${m % 60 ? pad(m % 60) : ''}`
    out.push(`TEMPO (já calculado, responda com isto): até ${limite ? `"${limite.e.title}" (${nomeDoDia(limite.ds, hoje)}, ${limite.e.start})` : `o fim de ${nomeDoDia(dia, hoje)}`} há ${h(livre)} livres.${t ? ` "${t.title}" leva cerca de ${h(t.estimate! * 60)}. ${livre >= t.estimate! * 60 ? 'DÁ tempo.' : 'NÃO dá tempo de terminar.'}` : ''}`)
  }
  for (const g of termosEm(pergunta).slice(0, 3)) if (/\b(que e|signific|explic|diferen|conceito|serve|calcul)/.test(q)) out.push(`DEFINIÇÃO CERTA: ${g.t}: ${g.d}`)
  poeAjuda()
  if (fora.length) out.push(`ATENÇÃO: nas tarefas, agenda e notas dela não existe nada com ${fora.map(n => `"${n}"`).join(' nem ')}.`)
  if (/\b(minhas?|meus?|eu)\b/.test(q)) out.push('Fale com ela por "você": "sua chefe é…", "você tem…". Nunca "minha" ou "eu tenho".')
  const para = pergunta.match(/\b(?:pr[ao]|para(?: [oa])?|[àa]o?)\s+(\p{Lu}[\p{L}]+)/u)?.[1]
  if (/\b(escrev\w*|redig\w*|respond\w*|mensagem|e-?mail|texto pr[ao])\b/.test(q)) out.push(`Ela quer um texto para mandar a alguém${para ? ` (comece com "Oi, ${para}!")` : ''}: escreva só a mensagem, em texto corrido, do jeito que ela mandaria, sem tópicos, sem rótulos e sem comentar. Use só fatos que estão nos DADOS. As TAREFAS ABERTAS ainda não foram feitas: não diga que já foram.`)
  return { texto: out.join('\n\n'), refs, usou }
}
