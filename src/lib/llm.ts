/*
 * "Cérebro grande" da Kai — um modelo de linguagem de verdade (tipo GPT), para conversar livre,
 * entender pedidos que as regras não pegam e responder sobre os SEUS dados.
 *
 *  • local  → roda no próprio aparelho (WebGPU). Baixa uma vez (~0,4 a 1,1 GB), depois funciona sem internet
 *             e nada sai do aparelho. Bom no PC; no celular só em aparelhos com WebGPU.
 *  • servidor → qualquer servidor compatível com a API do OpenAI que VOCÊ escolher, por URL
 *               (padrão: Ollama no próprio PC, http://localhost:11434, com o Gemma). Chave opcional,
 *               guardada só neste aparelho (localStorage), nunca vai para backup/sincronização.
 *
 * A resposta pode trazer ações (criar tarefa, lembrete…) num bloco JSON; elas aparecem para você
 * aprovar, como sempre — nada muda sozinho.
 */
import { styleHint, styleProfile } from './plano'
import type { Data } from './types'
import type { Action } from './ai'
import { iso, plusHour, toMin, pad } from './date'
import { contextoPara, type Refs } from './cerebroContexto'
import { fraseAcoes, PEDE_FORMULARIO, prepararAcao } from './cerebroAcoes'
import { retrieve, hitsContext } from './rag'
import { lerSegredo, gravarSegredo } from './segredo'

export type LlmMode = 'off' | 'local' | 'servidor' | 'pc'
export const SERVER_URL = 'http://localhost:11434'
export const SERVER_MODEL = 'gemma3:4b'
export const LOCAL_MODELS = [
  { id: 'Qwen3.5-2B-q4f16_1-MLC', nome: 'Qwen 3.5 2B · recomendado, ótimo português (~1,5 GB)', mb: 1500 },
  { id: 'Qwen3.5-4B-q4f16_1-MLC', nome: 'Qwen 3.5 4B · mais esperto (~2,8 GB) · PC bom', mb: 2800 },
  { id: 'Qwen3.5-0.8B-q4f16_1-MLC', nome: 'Qwen 3.5 0.8B · leve (~600 MB) · celular', mb: 600 },
  { id: 'Qwen3-4B-q4f16_1-MLC', nome: 'Qwen 3 4B · raciocínio (~2,5 GB)', mb: 2500 },
  { id: 'Phi-4-mini-instruct-q4f16_1-MLC', nome: 'Phi 4 mini · raciocínio (~2,5 GB)', mb: 2500 },
  { id: 'gemma-2-2b-it-q4f16_1-MLC', nome: 'Gemma 2 2B (~1,5 GB)', mb: 1500 },
  { id: 'Llama-3.2-3B-Instruct-q4f16_1-MLC', nome: 'Llama 3.2 3B (~2,2 GB)', mb: 2200 },
  { id: 'Llama-3.2-1B-Instruct-q4f16_1-MLC', nome: 'Llama 3.2 1B · rápido (~800 MB)', mb: 800 },
]
const K = { mode: 'kairotec:llm-mode', model: 'kairotec:llm-model', key: 'kairotec:llm-key', url: 'kairotec:llm-url', srvModel: 'kairotec:llm-srv-model' }
const get = (k: string) => { if (k === 'kairotec:llm-key') return lerSegredo(k) ?? ''; try { return localStorage.getItem(k) ?? '' } catch { return '' } }
const set = (k: string, v: string) => { if (k === 'kairotec:llm-key') return gravarSegredo(k, v); try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k) } catch { /* ignore */ } }
export const llmMode = (): LlmMode => {
  const m = get(K.mode)
  if (m === 'nuvem') { set(K.mode, ''); set(K.key, '') } // modo antigo (nuvem paga) → desliga e apaga a chave velha
  // no app do PC o cérebro "no aparelho" roda nativo (CPU), sem baixar nada do Hugging Face
  if ((m === 'local' || m === 'pc') && pcBrain()) return 'pc'
  return m === 'local' || m === 'pc' ? 'local' : m === 'servidor' ? 'servidor' : 'off'
}
/** Com o cérebro do PC ligado, carrega o modelo já (a 1ª resposta sai bem mais rápido). */
export const aquecerCerebro = (d?: Data) => { if (llmMode() === 'pc') pcBrain()?.aquecer?.(d && instrucoes(d)).catch(() => {}) }
/** Mantém o cérebro local na memória (PC parado): o nativo do .exe ou o Ollama no endereço local. */
export function manterAquecido() {
  const m = llmMode()
  if (m === 'pc') { aquecerCerebro(); return }
  if (m !== 'servidor') return
  try {
    const u = new URL(serverUrl()); if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname) && u.port !== '11434') return
    void fetch(`${u.protocol}//${u.host}/api/generate`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model: serverModel(), keep_alive: '30m' }) }).catch(() => {})
  } catch { /* endereço inválido */ }
}
/** Cérebro nativo do app de desktop (.exe), se existir. */
export const pcBrain = () => typeof window !== 'undefined' ? window.kairotecDesktop?.cerebro : undefined
export const PC_BRAIN = { nome: 'Qwen 3.5 2B (no próprio PC)', tamanho: '≈1,3 GB' }
export const llmModel = () => { const m = get(K.model); return m && LOCAL_MODELS.some(x => x.id === m) ? m : LOCAL_MODELS[0].id }
export const serverUrl = () => get(K.url) || SERVER_URL
export const serverModel = () => get(K.srvModel) || SERVER_MODEL
export const hasKey = () => !!get(K.key)
export function setLlm(p: { mode?: LlmMode; model?: string; key?: string; url?: string; serverModel?: string }) {
  if (p.mode !== undefined) set(K.mode, p.mode === 'off' ? '' : p.mode)
  if (p.model !== undefined) set(K.model, p.model)
  if (p.key !== undefined) set(K.key, p.key.trim())
  if (p.url !== undefined) set(K.url, p.url.trim())
  if (p.serverModel !== undefined) set(K.srvModel, p.serverModel.trim())
}
/** "localhost:11434", "http://x/v1/" → base com /v1, sem barra no fim. */
export function chatEndpoint(url: string): string {
  let u = url.trim().replace(/\/+$/, '') || SERVER_URL
  if (!/^https?:\/\//i.test(u)) u = 'http://' + u
  if (!/\/v1$/.test(u)) u += '/v1'
  return u + '/chat/completions'
}
export const webgpuOk = () => typeof navigator !== 'undefined' && 'gpu' in navigator

// ---------------- motor local (WebLLM) ----------------
type Engine = { chat: { completions: { create: (r: unknown) => Promise<{ choices: { message: { content: string } }[] } & AsyncIterable<{ choices: { delta?: { content?: string } }[] }>> } } }
let engine: Promise<Engine> | null = null, engineId = ''
export function loadLocal(onProg?: (p: number, txt: string) => void): Promise<Engine> {
  const id = llmModel()
  if (engine && engineId === id) return engine
  engineId = id
  // placas sem shader-f16 (comum em PC de empresa) não rodam os modelos q4f16: usa a versão q4f32 do mesmo modelo
  engine = (async () => {
    const gpu = (navigator as unknown as { gpu?: { requestAdapter: () => Promise<{ features: Set<string> } | null> } }).gpu
    const ad = await gpu?.requestAdapter().catch(() => null)
    const real = ad && !ad.features.has('shader-f16') ? id.replace('q4f16_1', 'q4f32_1') : id
    const m = await import('@mlc-ai/web-llm')
    return m.CreateMLCEngine(real, { initProgressCallback: r => onProg?.(r.progress, r.text) }) as unknown as Engine
  })()
  engine.catch(() => { engine = null })
  return engine
}

/** Jeito da Kai: no automático, profissional em dia útil das 8h às 18h e mais brincalhona fora disso. */
export function jeito(d: Data, now = new Date()): 'trabalho' | 'divertida' {
  const j = d.settings.kaiJeito ?? 'auto'
  if (j !== 'auto') return j
  return now.getDay() % 6 && now.getHours() >= 8 && now.getHours() < 18 ? 'trabalho' : 'divertida'
}
const TELAS = `COMO O APP É DIVIDIDO:
- Início: resumo do dia, recibo (a "impressorinha"), hábitos, diário.
- Entregas: as tarefas, em Quadro, Lista, Matriz ou Linha do tempo.
- Calendário: compromissos por ano, mês, semana ou lista.
- Notas (o caderno): páginas, pastas, bancos de dados, PDFs, desenho e áudio.
- Kai: a conversa com você, roupas, temas, rotinas e configuração.
- Insights: gráficos, metas e indicadores. Ajustes: aparência, backup, sincronização, widgets, atalhos.`

const LIMITES = `O QUE VOCÊ NÃO CONSEGUE (diga isso com naturalidade e ofereça o que dá para fazer):
- Enviar e-mail, WhatsApp ou mensagem, nem telefonar: você escreve o texto e ela copia e envia.
- Consultar a internet: cotação, notícia, clima e trânsito de agora você não sabe.
- Ver outros programas ou arquivos do aparelho, a não ser os que ela anexar na conversa.`

const REGRAS = `COMO VOCÊ TRABALHA, como uma boa secretária:
1. Fale com ela como "você" (a chefe dela é "sua chefe"). Comece pela resposta. Nada de "Olá", nada de repetir a pergunta, nada de se apresentar. Termine quando acabar a resposta: não feche oferecendo mais ajuda.
2. Sobre o dia, tarefas, agenda, pessoas e notas dela: use só o que está em DADOS. Copie nomes, datas e horas como estão lá. Os dias de atraso, os totais e os horários livres já estão calculados: não refaça a conta.
3. Se não estiver em DADOS, diga que não achou. Nunca invente tarefa, reunião, pessoa, número ou botão do app.
4. Sobre como usar o app: responda com o que está em COMO FUNCIONA NO APP e em COMO O APP É DIVIDIDO. Se não estiver lá, diga que não tem certeza e sugira a Central de ajuda (Ajustes → Ajuda e app).
5. Sobre o mundo (conceitos, textos, tradução, Excel, contas, ideias): responda com o que você sabe, sem citar as tarefas dela. Tradução: só o texto traduzido, na língua pedida. No Excel, fórmula em português com separador ;.
6. Se ela perguntar o que fazer ou estiver sobrecarregada: escolha no máximo 3 coisas, em ordem, com o motivo de cada uma (atraso, prazo, prioridade, alguém esperando). Diga também o que pode esperar.
7. Para preparar uma reunião: horário e local, o que as notas dizem, tarefas ligadas ao assunto e 2 ou 3 perguntas para levar.
8. Mensagens para outras pessoas: escreva o texto pronto para copiar, educado e curto, com os dados certos.
9. Chame tarefas e compromissos pelo nome. Se ela pedir para criar, mudar ou cancelar algo e você chegou até aqui, falta informação: pergunte qual é a tarefa, o dia ou a hora. Nunca diga que já fez.`

const EXEMPLOS = `EXEMPLOS DO JEITO CERTO (os nomes são de mentira):
Ela: "quando vejo minha médica?" → Você vê sua médica, a Dra. Lia, na quinta-feira, 12/06, às 9h.
Ela: "tenho algo com o Pedro?" → Não achei nada com o Pedro na sua agenda nem nas tarefas.
Ela: "o que é lead time?" → É o tempo total entre o pedido e a entrega. Se você pede na segunda e recebe na sexta, o lead time é de 4 dias.`

/** Parte fixa das instruções: não muda de uma pergunta para outra, então o aparelho lê uma vez só e reaproveita. */
export const instrucoes = (d: Data): string => {
  const estilo = { curto: 'Responda bem curto: 1 a 3 frases.', detalhado: 'Responda completo e detalhado.', normal: 'Responda curto e claro; detalhe só quando a pergunta pedir.' }[d.settings.kaiEstilo ?? 'normal']
  const persona = d.settings.kaiPersona ? { animada: 'Tom ANIMADO: energia alta, celebra conquistas.', calma: 'Tom CALMO: acolhedor, frases suaves.', direta: 'Tom DIRETO: sem rodeios e sem emoji.' }[d.settings.kaiPersona] : ''
  return `Você é a Kai, secretária pessoal dentro do app Kairotec (planner de tarefas, agenda e caderno). Fale português do Brasil, com carinho e competência, no máximo 1 emoji. ${estilo} ${persona}
Formato: Markdown simples. **Negrito** no que importa, listas com -, tabela só para comparar.

${REGRAS}

${TELAS}

${LIMITES}

${EXEMPLOS}`
}
/** Parte que muda: o jeito da hora, os dados escolhidos para esta pergunta e os trechos das notas. */
const parteDoDia = (d: Data, ctx: string, notas: string) => `${jeito(d) === 'divertida' ? 'Agora pode ser mais leve e brincalhona.' : 'Agora é horário de trabalho: seja direta.'} ${d.settings.kaiImitar !== false ? styleHint(styleProfile(d.settings.kaiFrases ?? [])) : ''}

DADOS:
${notas ? notas + '\n\n' : ''}${ctx}`

export type ChatMsg = { role: 'user' | 'assistant'; content: string }
type Pedido = { role: 'system' | ChatMsg['role']; content: string }

const NEED: Record<string, string[]> = { criar_tarefa: ['titulo'], mudar_tarefa: ['id'], mover_prazo: ['id', 'prazo'], concluir: ['id'], apagar_tarefa: ['id'], subtarefas: ['id', 'itens'], criar_evento: ['titulo', 'data', 'inicio'], mover_evento: ['id'], apagar_evento: ['id'], criar_nota: ['titulo'], lembrete: ['texto', 'at'], registrar_feito: ['titulo'], gasto: ['valor', 'desc'], criar_meta: ['titulo'] }
const DE_EVENTO = new Set(['mover_evento', 'apagar_evento'])
/** '2026-12-31' de verdade (o modelo às vezes escreve 31/12 ou um dia que não existe) */
function dataBoa(v: unknown, now = new Date()): string | undefined {
  const t = String(v ?? '').trim()
  const a = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/), b = a ? null : t.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/)
  if (!a && !b) return
  const mm = +(a ?? b)![2], dd = a ? +a[3] : +b![1]
  let y = a ? +a[1] : +(b![3] ?? now.getFullYear())
  if (b && !b[3] && new Date(y, mm - 1, dd) < new Date(y, now.getMonth() - 1, now.getDate())) y++ // "05/01" dito em dezembro é do ano que vem
  const x = new Date(y, mm - 1, dd); return x.getMonth() === mm - 1 && x.getDate() === dd ? iso(x) : undefined
}
const horaBoa = (v: unknown): string | undefined => { const m = String(v ?? '').trim().match(/^(\d{1,2})(?:[:h](\d{2}))?h?$/i); return m && +m[1] < 24 && +(m[2] ?? 0) < 60 ? `${pad(+m[1])}:${m[2] ?? '00'}` : undefined }
/** Confere as ações que o modelo propôs: tipo conhecido, tarefa ou evento que existe, datas e horas de verdade. */
export function cleanActions(xs: unknown, d: Data, refs: Refs = {}): Action[] {
  if (!Array.isArray(xs)) return []
  const vistas = new Set<string>()
  return (xs as Record<string, unknown>[]).map(a => {
    if (!a || typeof a !== 'object') return null
    const b: Record<string, unknown> = Object.fromEntries(Object.entries(a).filter(([, v]) => v !== null && v !== ''))
    const tipo = String(b.tipo); if (!NEED[tipo]) return null
    for (const k of ['prazo', 'data']) if (k in b) { const x = dataBoa(b[k]); if (x) b[k] = x; else delete b[k] }
    for (const k of ['inicio', 'fim']) if (k in b) { const x = horaBoa(b[k]); if (x) b[k] = x; else delete b[k] }
    if ('prioridade' in b) { const p = String(b.prioridade).toLowerCase().replace('é', 'e'); if (['alta', 'media', 'baixa'].includes(p)) b.prioridade = p; else delete b.prioridade }
    if ('horas' in b && !(Number(b.horas) > 0)) delete b.horas; else if ('horas' in b) b.horas = Number(b.horas)
    if ('id' in b) {
      const id = refs[String(b.id).toUpperCase()] ?? String(b.id), lista: { id: string }[] = DE_EVENTO.has(tipo) ? d.events : d.tasks
      const t = lista.find(x => x.id === id) ?? (id.length > 3 ? lista.find(x => x.id.startsWith(id)) : undefined); if (!t) return null
      b.id = t.id
    }
    if (NEED[tipo].some(k => b[k] === undefined)) return null
    if (tipo === 'criar_evento' && (!b.fim || toMin(String(b.fim)) <= toMin(String(b.inicio)))) b.fim = plusHour(String(b.inicio))
    if (tipo === 'mover_evento') {
      const e = d.events.find(x => x.id === b.id)!; if (!b.data && !b.inicio) return null
      const ini = String(b.inicio ?? e.start), dur = Math.max(15, toMin(e.end) - toMin(e.start)), fim = String(b.fim ?? '')
      const f = fim && toMin(fim) > toMin(ini) && b.inicio && fim !== e.end ? toMin(fim) : Math.min(23 * 60 + 59, toMin(ini) + dur)
      Object.assign(b, { data: b.data ?? e.date, inicio: ini, fim: `${pad(Math.floor(f / 60))}:${pad(f % 60)}` })
    }
    if (tipo === 'mudar_tarefa') {
      if (!['backlog', 'todo', 'doing', 'review'].includes(String(b.status))) delete b.status
      const t = d.tasks.find(x => x.id === b.id)!; if (b.titulo === t.title) delete b.titulo
      if (b.prioridade === t.priority) delete b.prioridade
      if (b.status === t.status) delete b.status
      if (b.projeto && !d.projects.some(p => p.id !== t.projectId && p.name.toLowerCase().includes(String(b.projeto).toLowerCase()))) delete b.projeto
      if (!['titulo', 'prioridade', 'status', 'projeto', 'horas', 'resp'].some(k => b[k])) return null
    }
    if (tipo === 'subtarefas') { b.itens = Array.isArray(b.itens) ? b.itens.map(x => String(x).trim()).filter(Boolean).slice(0, 15) : []; if (!(b.itens as string[]).length) return null }
    if (tipo === 'lembrete') { const t = new Date(String(b.at)); if (isNaN(+t)) return null; b.at = t.toISOString() }
    if (tipo === 'criar_nota' && !b.conteudo) b.conteudo = ''
    const chave = JSON.stringify(b); if (vistas.has(chave)) return null
    vistas.add(chave); return b
  }).filter(Boolean) as unknown as Action[]
}
/** Tira do texto os apelidos internos (T1, E2) que o modelo às vezes repete. */
export function semCodigos(t: string, refs: Refs): string {
  if (!Object.keys(refs).length) return t
  return t.replace(/\s*[([]((?:[TE]\d{1,2})(?:\s*(?:,|e)\s*[TE]\d{1,2})*)[)\]]/g, (m, c: string) => c.split(/\s*(?:,|e)\s*/).every(x => refs[x]) ? '' : m)
    .replace(/(^|[\s*])([TE]\d{1,2})\b(?:\s*[:·–-])?\s+(?=\S)/gm, (m, a: string, c: string) => refs[c] ? a : m)
}
/** Separa o texto das ações (bloco ```acoes``` ou JSON {resposta, acoes}) e valida o que veio. */
/** O que mostrar enquanto a resposta chega: sem o bloco de ações (nem o pedaço dele que ainda está chegando). */
export function textoVisivel(raw: string): string {
  return raw.replace(/<think>[\s\S]*?(<\/think>|$)/g, '')
    .replace(/```(?:acoes|json)?\s*\[[\s\S]*?\]\s*```/g, '')
    .replace(/```(?:acoes|json)[\s\S]*$/, '')
    .trim()
}
export function parseReply(raw: string, d: Data, refs: Refs = {}, esquema?: object): { texto: string; acoes: Action[] } {
  raw = raw.replace(/<think>[\s\S]*?(<\/think>|$)/g, '').trim()
  let j = raw.trim().replace(/^```(?:json)?\s*|\s*```$/g, '')
  if (/^"(acoes|resposta)"\s*:/.test(j)) j = '{' + j // o motor do PC às vezes come a primeira chave
  if (j.startsWith('{')) { try { const o = JSON.parse(j) as { resposta?: string; acoes?: unknown }; const acoes = cleanActions(comFixos(o.acoes, esquema), d, refs); if (typeof o.resposta === 'string' || Array.isArray(o.acoes)) return { texto: semCodigos((o.resposta ?? '').trim(), refs) || (acoes.length ? fraseAcoes(d, acoes) : 'Não consegui montar esse pedido. Pode dizer de outro jeito, com o nome da tarefa ou da reunião?'), acoes } } catch { /* segue */ } }
  const m = raw.match(/```(?:acoes|json)?\s*(\[[\s\S]*?\])\s*```/)
  let acoes: Action[] = []
  if (m) { try { acoes = cleanActions(JSON.parse(m[1]), d, refs) } catch { /* ignora ações malformadas */ } }
  // tira só o bloco de ações; blocos de código normais (fórmulas, exemplos) ficam na resposta
  return { texto: semCodigos(textoVisivel(raw), refs) || (acoes.length ? 'Preparei isso para você 👇' : '…'), acoes }
}

export interface LlmReply { texto: string; acoes: Action[]; fontes: string[]; usou: string }

/** Lê um stream SSE no formato do OpenAI (data: {...}) e chama onTexto com o texto acumulado. */
async function lerSse(r: Response, onTexto: (t: string) => void): Promise<string> {
  const leitor = r.body!.getReader(), dec = new TextDecoder()
  let buf = '', tudo = ''
  for (;;) {
    const { done, value } = await leitor.read(); if (done) break
    buf += dec.decode(value, { stream: true })
    const linhas = buf.split('\n'); buf = linhas.pop() ?? ''
    for (const l of linhas) {
      const m = l.match(/^data:\s*(.*)$/); if (!m || m[1] === '[DONE]') continue
      try { const j = JSON.parse(m[1]) as { choices?: { delta?: { content?: string } }[] }; const c = j.choices?.[0]?.delta?.content; if (c) { tudo += c; onTexto(tudo) } } catch { /* pedaço quebrado */ }
    }
  }
  return tudo
}

const MARCA_ANEXO = '\n\n[Arquivo anexado:'
/** Quantas letras cabem no pedido (≈3 por token), deixando espaço para a resposta. Passar disso dava erro e a Kai não respondia. */
const CABE = { pc: 20000, local: 9600, servidor: 9600 }
/**
 * Faz a conversa caber na memória do modelo: a pergunta e as instruções ficam sempre;
 * saem primeiro as mensagens mais antigas, e arquivos anexados lá atrás viram só um trecho.
 */
export function caber(sistema: string, hist: ChatMsg[], max: number): Pedido[] {
  const cortar = (t: string, n: number) => t.length > n ? t.slice(0, Math.max(0, n)) + '…' : t
  const ultima = hist[hist.length - 1]
  if (!ultima) return [{ role: 'system', content: sistema }]
  const sys = cortar(sistema, max - 1500), fim = { ...ultima, content: cortar(ultima.content, Math.max(1500, max - sys.length)) }
  let sobra = max - sys.length - fim.content.length
  const antes: ChatMsg[] = []
  for (const m of hist.slice(0, -1).slice(-8).reverse()) {
    const c = cortar(m.content, m.content.includes(MARCA_ANEXO) ? 900 : 1200)
    if (c.length > sobra) break
    sobra -= c.length; antes.unshift({ ...m, content: c })
  }
  while (antes[0]?.role === 'assistant') antes.shift() // a conversa sempre começa por uma fala da pessoa
  return [{ role: 'system', content: sys }, ...antes, fim]
}

/** Tudo o que vai para o modelo: instruções fixas, dados escolhidos para esta pergunta, trechos das notas e a conversa. */
export async function montarPedido(d: Data, hist: ChatMsg[], mode: 'pc' | 'local' | 'servidor', now = new Date()) {
  const msgs = hist.slice(-10), falas = msgs.filter(m => m.role === 'user').map(m => m.content.split(MARCA_ANEXO)[0])
  const q = falas[falas.length - 1] ?? '', comArquivo = !!msgs[msgs.length - 1]?.content.includes(MARCA_ANEXO)
  const hits = comArquivo ? [] : (await retrieve(d, q, mode === 'pc' ? 4 : 2).catch(() => [])).filter((h, _, a) => h.score >= a[0].score * .35)
  const ctx = contextoPara(d, q, now, { enxuto: comArquivo, tarefas: mode === 'pc' ? 14 : 9, anteriores: falas.slice(0, -1), trechos: hits })
  const notas = hitsContext(hits), fontes = [...new Set(hits.map(h => h.title))]
  const acao = comArquivo ? null : prepararAcao(d, q, ctx.refs, now)
  if (acao?.esquema) msgs[msgs.length - 1] = { role: 'user', content: msgs[msgs.length - 1].content + PEDE_FORMULARIO }
  const usou = [...ctx.usou, ...(fontes.length ? [`trechos de ${fontes.join(', ')}`] : [])]
  // os apelidos T1/E2 só servem para preencher o formulário; na conversa eles vazavam para o texto
  const texto = acao?.esquema ? ctx.texto : ctx.texto.replace(/(^|\s)[TE]\d{1,2} (?=")/gm, '$1')
  return { msgs: caber(instrucoes(d) + '\n\n' + parteDoDia(d, texto, notas), msgs, CABE[mode]), refs: ctx.refs, pronta: acao?.pronta, esquema: acao?.esquema, fontes, usou: (usou.length ? usou.join(' · ') : 'só a pergunta') + '. Páginas privadas e travadas ficam de fora.' }
}

/** O formulário já diz o tipo, a data e a tarefa: se o servidor escolhido não obedecer ao formato, estes valores mandam. */
export function comFixos(xs: unknown, esquema?: object): unknown {
  const props = (esquema as { properties?: { acoes?: { items?: { properties?: Record<string, { const?: unknown }> } } } } | undefined)?.properties?.acoes?.items?.properties
  if (!props || !Array.isArray(xs)) return xs
  const fixos = Object.fromEntries(Object.entries(props).filter(([, p]) => 'const' in p).map(([k, p]) => [k, p.const]))
  return xs.map(x => ({ ...(x as object), ...fixos }))
}
/** Pergunta ao cérebro grande. Com onTexto, a resposta chega palavra por palavra (o texto vai acumulando). */
export async function askLlm(d: Data, hist: ChatMsg[], onProg?: (p: number, txt: string) => void, onTexto?: (parcial: string) => void): Promise<LlmReply> {
  const mode = llmMode()
  if (mode === 'off') throw new Error('Cérebro grande desligado')
  const { msgs, refs, pronta, esquema, fontes, usou } = await montarPedido(d, hist, mode)
  if (pronta) { const acoes = cleanActions(pronta, d, refs); if (acoes.length) return { texto: fraseAcoes(d, acoes), acoes, fontes: [], usou } }
  const mostrar = (t: string) => esquema ? undefined : onTexto?.(semCodigos(textoVisivel(t), refs))
  const pronto = (raw: string): LlmReply => { const r = parseReply(raw, d, refs, esquema); return { ...r, acoes: esquema ? r.acoes : [], fontes: esquema ? [] : fontes, usou } }
  if (mode === 'servidor') {
    const key = get(K.key)
    const r = await fetch(chatEndpoint(serverUrl()), {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(key ? { authorization: `Bearer ${key}` } : {}) },
      body: JSON.stringify({ model: serverModel(), temperature: .3, max_tokens: 1000, stream: !!onTexto && !esquema, ...(esquema ? { response_format: { type: 'json_schema', json_schema: { name: 'acoes', schema: esquema } } } : {}), messages: msgs }),
    }).catch(() => { throw new Error(`Não achei o servidor em ${serverUrl()} — ele está ligado?`) })
    if (r.status === 401 || r.status === 403) throw new Error('O servidor recusou a chave')
    if (!r.ok) throw new Error(`O servidor respondeu ${r.status}`)
    if (onTexto && /event-stream/.test(r.headers.get('content-type') ?? '') && r.body) return pronto(await lerSse(r, mostrar))
    const j = await r.json() as { choices?: { message?: { content?: string } }[] }
    return pronto(j.choices?.[0]?.message?.content ?? '')
  }
  if (mode === 'local') {
    const e = await loadLocal(onProg)
    const semPensar = /qwen3/i.test(llmModel()) ? { extra_body: { enable_thinking: false } } : {}
    const it = await e.chat.completions.create({ ...semPensar, stream: true, messages: msgs, temperature: esquema ? .1 : .3, max_tokens: 900, ...(esquema ? { response_format: { type: 'json_object', schema: JSON.stringify(esquema) } } : {}) })
    let raw = ''
    for await (const c of it) { const t = c.choices[0]?.delta?.content; if (t) { raw += t; mostrar(raw) } }
    return pronto(raw)
  }
  const c = pcBrain()!
  let st = await c.estado()
  if (!st.pronto) {
    // primeira vez: baixa o cérebro do GitHub mostrando o progresso
    const off = c.onEstado(e => { if (e.baixando?.total) onProg?.(e.baixando.feito / e.baixando.total, `Baixando o cérebro da Kai: ${Math.round(e.baixando.feito / 1048576)} de ${Math.round(e.baixando.total / 1048576)} MB (só desta vez)`) })
    try { st = await c.baixar() } finally { off() }
    if (!st.pronto) throw new Error(st.erro ? `Não consegui baixar o cérebro: ${st.erro}. Em Kai → Configurar dá para tentar de novo ou escolher o arquivo.` : 'O cérebro ainda não foi baixado')
  }
  if (!st.carregado) onProg?.(1, 'Acordando o cérebro da Kai…')
  let parcial = ''
  const off = onTexto && c.onPedaco ? c.onPedaco(p => { parcial += p; mostrar(parcial) }) : undefined
  try { return pronto(await c.conversar(msgs, { maxTokens: 900, temperature: esquema ? .1 : .3, aosPoucos: !!onTexto && !esquema, fixo: instrucoes(d), esquema })) } finally { off?.() }
}

/** "lembre que meu chefe é o Paulo" → fato guardado para a Kai usar nas conversas. */
export function factFrom(text: string): string | null {
  const m = text.trim().match(/^(?:kai[, ]+)?(?:lembre|lembra|guarde|guarda|grave|memorize|anote|anota)(?:-se)?\s+(?:que|isso:?)\s+(.{4,240})$/i)
  if (!m || /\b(\d{1,2}\s*h|\d{1,2}:\d{2}|[àa]s \d|amanh[ãa]|hoje|depois de amanh)/i.test(m[1])) return null
  return m[1].replace(/[.!]+$/, '')
}

/** Resume uma conversa em 1-2 frases com o cérebro (para a Kai lembrar depois). null se o cérebro estiver desligado ou falhar. */
export async function resumirConversa(linhas: ChatMsg[]): Promise<string | null> {
  if (llmMode() === 'off' || !linhas.length) return null
  const texto = linhas.slice(-16).map(m => `${m.role === 'user' ? 'Pessoa' : 'Kai'}: ${m.content.slice(0, 400)}`).join('\n')
  const pedido: ChatMsg[] = [{ role: 'user', content: `Resuma esta conversa em no máximo 2 frases curtas, em português, dizendo o assunto e o que ficou combinado. Só o resumo, sem introdução.\n\n${texto}` }]
  try {
    const mode = llmMode()
    let r = ''
    if (mode === 'pc') r = await pcBrain()!.conversar([{ role: 'system', content: 'Você resume conversas em português, bem curto.' }, ...pedido], { maxTokens: 120 })
    else if (mode === 'local') { const e = await loadLocal(); r = (await e.chat.completions.create({ messages: pedido, temperature: .2, max_tokens: 120 })).choices[0]?.message.content ?? '' }
    else {
      const key = get(K.key)
      const x = await fetch(chatEndpoint(serverUrl()), { method: 'POST', headers: { 'content-type': 'application/json', ...(key ? { authorization: `Bearer ${key}` } : {}) }, body: JSON.stringify({ model: serverModel(), temperature: .2, max_tokens: 120, messages: pedido }) })
      if (!x.ok) return null
      r = ((await x.json()) as { choices?: { message?: { content?: string } }[] }).choices?.[0]?.message?.content ?? ''
    }
    r = r.replace(/<think>[\s\S]*?(<\/think>|$)/g, '').trim()
    return r ? r.slice(0, 300) : null
  } catch { return null }
}
