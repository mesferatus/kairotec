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
import { iso, addDays } from './date'
import { eventsOn } from './recur'
import { estimateBias } from './projetos'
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
export const aquecerCerebro = () => { if (llmMode() === 'pc') pcBrain()?.aquecer?.().catch(() => {}) }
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

// ---------------- contexto: o que a Kai sabe de você ----------------
export function contextOf(d: Data, now = new Date()): string {
  const t = iso(now)
  const open = d.tasks.filter(x => x.status !== 'done').sort((a, b) => (a.due ?? '9').localeCompare(b.due ?? '9')).slice(0, 40)
  const proj = (id?: string) => d.projects.find(p => p.id === id)?.name
  const evs = Array.from({ length: 7 }, (_, i) => iso(addDays(now, i))).flatMap(ds => eventsOn(d.events, ds).map(e => `${ds} ${e.start}-${e.end} ${e.title}`)).slice(0, 30)
  const done7 = d.tasks.filter(x => x.doneAt && x.doneAt >= iso(addDays(now, -7))).length
  const bias = estimateBias(d)
  return [
    `Hoje: ${now.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })} (${t}), ${now.toTimeString().slice(0, 5)}.`,
    `Nome: ${d.settings.userName || '(não informado)'}.`,
    (d.settings.kaiFatos ?? []).length ? `Coisas que ela pediu para você lembrar:\n${d.settings.kaiFatos!.map(f => '- ' + f).join('\n')}` : '',
    (d.settings.kaiMemorias ?? []).length ? `Conversas anteriores com ela (resumo, mais recentes por último):\n${d.settings.kaiMemorias!.slice(-8).map(m => '- ' + m).join('\n')}` : '',
    `Tarefas abertas (id · título · prazo · prioridade · projeto · status):\n${open.map(x => `- ${x.id.slice(0, 6)} · ${x.title} · ${x.due ?? 'sem prazo'} · ${x.priority} · ${proj(x.projectId) ?? '-'} · ${x.status}${(x.adiamentos ?? 0) >= 3 ? ` · adiada ${x.adiamentos}x` : ''}`).join('\n') || '(nenhuma)'}`,
    `Agenda dos próximos 7 dias:\n${evs.join('\n') || '(vazia)'}`,
    `Concluídas nos últimos 7 dias: ${done7}.${bias ? ` Ela costuma levar ${bias.toFixed(1)}x o tempo estimado.` : ''}`,
    `Projetos: ${d.projects.map(p => p.name).join(', ') || '(nenhum)'}.`,
    `Páginas de notas: ${d.notes.filter(n => !n.trashed && !n.privada).slice(0, 30).map(n => n.title).join(', ') || '(nenhuma)'}.`,
  ].filter(Boolean).join('\n\n')
}

/** O que foi mandado para o cérebro (para mostrar "o que a Kai usou" embaixo da resposta). */
export function oQueUsou(d: Data, fontes: string[] = [], now = new Date()): string {
  const abertas = Math.min(40, d.tasks.filter(x => x.status !== 'done').length)
  const evs = Array.from({ length: 7 }, (_, i) => iso(addDays(now, i))).reduce((n, ds) => n + eventsOn(d.events, ds).length, 0)
  const partes = [`${abertas} tarefas abertas`, `${Math.min(30, evs)} compromissos dos próximos 7 dias`, `${d.projects.length} nomes de projeto`,
    `títulos de ${Math.min(30, d.notes.filter(n => !n.trashed && !n.privada).length)} páginas`]
  if (fontes.length) partes.push(`trechos de ${fontes.join(', ')}`)
  if ((d.settings.kaiFatos ?? []).length) partes.push(`${d.settings.kaiFatos!.length} coisas que você pediu para lembrar`)
  if ((d.settings.kaiMemorias ?? []).length) partes.push(`resumo de ${Math.min(8, d.settings.kaiMemorias!.length)} conversas anteriores`)
  return partes.join(' · ') + '. Páginas privadas e travadas ficam de fora.'
}

/** Jeito da Kai: no automático, profissional em dia útil das 8h às 18h e mais brincalhona fora disso. */
export function jeito(d: Data, now = new Date()): 'trabalho' | 'divertida' {
  const j = d.settings.kaiJeito ?? 'auto'
  if (j !== 'auto') return j
  return now.getDay() % 6 && now.getHours() >= 8 && now.getHours() < 18 ? 'trabalho' : 'divertida'
}
const SYSTEM = (d: Data, mode: 'texto' | 'json' = 'texto', notas = '') => `Você é a Kai, assistente pessoal fofa e muito competente dentro do app Kairotec (planner de entregas, agenda e caderno). Fale português do Brasil, de forma ${d.settings.kaiEstilo === 'curto' ? 'bem curta (1-3 frases)' : d.settings.kaiEstilo === 'detalhado' ? 'completa e detalhada' : 'clara e objetiva'}, calorosa, com no máximo 1 emoji. ${jeito(d) === 'divertida' ? 'Agora pode ser mais brincalhona e leve, com humor.' : 'Agora é horário de trabalho: seja direta e profissional.'} ${d.settings.kaiPersona ? { animada: 'Sua personalidade é ANIMADA: energia alta, celebra conquistas, exclamações e entusiasmo.', calma: 'Sua personalidade é CALMA: tom tranquilo e acolhedor, frases suaves, sem exclamações em excesso.', direta: 'Sua personalidade é DIRETA: vá direto ao ponto, sem rodeios, sem emoji, sem cumprimentos.' }[d.settings.kaiPersona] : ''} ${d.settings.kaiImitar !== false ? styleHint(styleProfile(d.settings.kaiFrases ?? [])) : ''} Você responde QUALQUER pergunta, como um assistente de IA completo: conhecimento geral, explicar conceitos, escrever e revisar textos e e-mails, traduzir, resumir, fazer contas, dar ideias, ajudar no trabalho (logística, Excel, indicadores) e conversar. Para Excel, dê a fórmula pronta em português (PROCV, SOMASES…, separador ;) e explique em uma linha. Se pedirem tradução (inglês, alemão, espanhol), traduza mantendo o tom do original. Use os dados abaixo quando a pergunta for sobre o dia, prazos, prioridades e planejamento dela. Nunca invente tarefas ou eventos que não estão nos dados; se não souber algo com certeza, diga. Formate a resposta em Markdown simples quando ajudar a leitura: **negrito** nos pontos-chave, listas com - ou 1., títulos curtos com ### só em respostas longas, \`código\` para fórmulas do Excel e tabelas | só para comparar coisas. Respostas curtas ficam em texto corrido.

${mode === 'json' ? 'Responda SEMPRE em JSON: {"resposta": "seu texto", "acoes": [ ...ações, ou [] se não for para agir ]}.' : 'Se a pessoa pedir para FAZER algo no app, termine a resposta com um bloco exatamente assim:'}
\`\`\`acoes
[ ...lista JSON de ações... ]
\`\`\`
Ações possíveis (datas AAAA-MM-DD, horas HH:MM, "id" = id curto da tarefa):
{"tipo":"criar_tarefa","titulo":"...","prazo":"...","prioridade":"alta|media|baixa","horas":2}
{"tipo":"mover_prazo","id":"...","prazo":"..."}
{"tipo":"concluir","id":"..."}
{"tipo":"subtarefas","id":"...","itens":["...","..."]}
{"tipo":"criar_evento","titulo":"...","data":"...","inicio":"09:00","fim":"10:00"}
{"tipo":"criar_nota","titulo":"...","conteudo":"texto em markdown"}
{"tipo":"lembrete","texto":"...","at":"AAAA-MM-DDTHH:MM"}
{"tipo":"apagar_tarefa","id":"..."}
Só inclua o bloco se for para agir. As ações serão mostradas para ela aprovar.

DADOS DELA:
${contextOf(d)}${notas ? '\n\n' + notas : ''}`

export type ChatMsg = { role: 'user' | 'assistant'; content: string }

const TIPOS = new Set(['criar_tarefa', 'mover_prazo', 'concluir', 'subtarefas', 'criar_evento', 'criar_nota', 'lembrete', 'registrar_feito', 'gasto', 'criar_meta', 'apagar_tarefa'])
/** Valida as ações que o modelo propôs (tipo conhecido, tarefa existente, campos obrigatórios). */
export function cleanActions(xs: unknown, d: Data): Action[] {
  if (!Array.isArray(xs)) return []
  const need: Record<string, string[]> = { criar_tarefa: ['titulo'], mover_prazo: ['id', 'prazo'], concluir: ['id'], apagar_tarefa: ['id'], subtarefas: ['id', 'itens'], criar_evento: ['titulo', 'data', 'inicio', 'fim'], criar_nota: ['titulo'], lembrete: ['texto', 'at'], registrar_feito: ['titulo'], gasto: ['valor', 'desc'], criar_meta: ['titulo'] }
  return (xs as Record<string, unknown>[]).filter(a => a && TIPOS.has(String(a.tipo)) && (need[String(a.tipo)] ?? []).every(k => a[k] !== undefined && a[k] !== '')).map(a => {
    const b = Object.fromEntries(Object.entries(a).filter(([, v]) => v !== null && v !== ''))
    if ('id' in b) { const t = d.tasks.find(x => x.id === b.id || x.id.startsWith(String(b.id))); return t ? { ...b, id: t.id } : null }
    if (b.tipo === 'lembrete') { const t = new Date(String(b.at)); return isNaN(+t) ? null : { ...b, at: t.toISOString() } }
    if (b.tipo === 'criar_nota' && !b.conteudo) b.conteudo = ''
    return b
  }).filter(Boolean) as Action[]
}
/** Separa o texto das ações (bloco ```acoes``` ou JSON {resposta, acoes}) e valida o que veio. */
/** O que mostrar enquanto a resposta chega: sem o bloco de ações (nem o pedaço dele que ainda está chegando). */
export function textoVisivel(raw: string): string {
  return raw.replace(/<think>[\s\S]*?(<\/think>|$)/g, '')
    .replace(/```(?:acoes|json)?\s*\[[\s\S]*?\]\s*```/g, '')
    .replace(/```(?:acoes|json)[\s\S]*$/, '')
    .trim()
}
export function parseReply(raw: string, d: Data): { texto: string; acoes: Action[] } {
  raw = raw.replace(/<think>[\s\S]*?(<\/think>|$)/g, '').trim()
  const j = raw.trim().replace(/^```(?:json)?\s*|\s*```$/g, '')
  if (j.startsWith('{')) { try { const o = JSON.parse(j) as { resposta?: string; acoes?: unknown }; if (typeof o.resposta === 'string') { const acoes = cleanActions(o.acoes, d); return { texto: o.resposta.trim() || (acoes.length ? 'Preparei isso para você 👇' : '…'), acoes } } } catch { /* segue */ } }
  const m = raw.match(/```(?:acoes|json)?\s*(\[[\s\S]*?\])\s*```/)
  let acoes: Action[] = []
  if (m) { try { acoes = cleanActions(JSON.parse(m[1]), d) } catch { /* ignora ações malformadas */ } }
  // tira só o bloco de ações; blocos de código normais (fórmulas, exemplos) ficam na resposta
  return { texto: textoVisivel(raw) || (acoes.length ? 'Preparei isso para você 👇' : '…'), acoes }
}

// Esquema das ações: o modelo é OBRIGADO a seguir este formato (saída estruturada).
const ACTION_SCHEMA = {
  type: 'object',
  properties: {
    tipo: { type: 'string', enum: ['criar_tarefa', 'mover_prazo', 'concluir', 'subtarefas', 'criar_evento', 'criar_nota', 'lembrete'] },
    titulo: { type: 'string' }, id: { type: 'string' }, prazo: { type: 'string' }, prioridade: { type: 'string', enum: ['alta', 'media', 'baixa'] },
    horas: { type: 'number' }, itens: { type: 'array', items: { type: 'string' } }, data: { type: 'string' }, inicio: { type: 'string' }, fim: { type: 'string' },
    conteudo: { type: 'string' }, texto: { type: 'string' }, at: { type: 'string' },
  },
  required: ['tipo'],
}
const REPLY_SCHEMA = { type: 'object', properties: { resposta: { type: 'string' }, acoes: { type: 'array', items: ACTION_SCHEMA } }, required: ['resposta', 'acoes'] }

export interface LlmReply { texto: string; acoes: Action[]; fontes: string[] }

/** Pergunta ao cérebro grande: busca nas notas (RAG) → modelo com saída estruturada → ações validadas. */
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

/**
 * Pergunta ao cérebro grande. Com onTexto, a resposta chega palavra por palavra (o texto vai acumulando);
 * sem onTexto, vem inteira (modo JSON estruturado, mais preciso nas ações).
 */
export async function askLlm(d: Data, hist: ChatMsg[], onProg?: (p: number, txt: string) => void, onTexto?: (parcial: string) => void): Promise<LlmReply> {
  const msgs = hist.slice(-10)
  const mode = llmMode()
  const q = [...msgs].reverse().find(m => m.role === 'user')?.content ?? ''
  const hits = await retrieve(d, q).catch(() => [])
  const notas = hitsContext(hits), fontes = [...new Set(hits.map(h => h.title))]
  if (mode === 'servidor' && onTexto) {
    const key = get(K.key)
    const r = await fetch(chatEndpoint(serverUrl()), {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(key ? { authorization: `Bearer ${key}` } : {}) },
      body: JSON.stringify({ model: serverModel(), temperature: .3, max_tokens: 1500, stream: true, messages: [{ role: 'system', content: SYSTEM(d, 'texto', notas) }, ...msgs] }),
    }).catch(() => { throw new Error(`Não achei o servidor em ${serverUrl()} — ele está ligado?`) })
    if (r.status === 401 || r.status === 403) throw new Error('O servidor recusou a chave')
    if (!r.ok) throw new Error(`O servidor respondeu ${r.status}`)
    let raw: string
    if (/event-stream/.test(r.headers.get('content-type') ?? '') && r.body) raw = await lerSse(r, t => onTexto(textoVisivel(t)))
    else { const j = await r.json() as { choices?: { message?: { content?: string } }[] }; raw = j.choices?.[0]?.message?.content ?? '' }
    return { ...parseReply(raw, d), fontes }
  }
  if (mode === 'servidor') {
    const key = get(K.key)
    const r = await fetch(chatEndpoint(serverUrl()), {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(key ? { authorization: `Bearer ${key}` } : {}) },
      body: JSON.stringify({ model: serverModel(), temperature: .3, max_tokens: 1500, response_format: { type: 'json_object' },
        messages: [{ role: 'system', content: SYSTEM(d, 'json', notas) }, ...msgs] }),
    }).catch(() => { throw new Error(`Não achei o servidor em ${serverUrl()} — ele está ligado?`) })
    if (r.status === 401 || r.status === 403) throw new Error('O servidor recusou a chave')
    if (!r.ok) throw new Error(`O servidor respondeu ${r.status}`)
    const j = await r.json() as { choices?: { message?: { content?: string } }[] }
    return { ...parseReply(j.choices?.[0]?.message?.content ?? '', d), fontes }
  }
  if (mode === 'local' && onTexto) {
    const e = await loadLocal(onProg)
    const semPensar = /qwen3/i.test(llmModel()) ? { extra_body: { enable_thinking: false } } : {}
    const it = await e.chat.completions.create({ ...semPensar, stream: true, messages: [{ role: 'system', content: SYSTEM(d, 'texto', notas) }, ...msgs], temperature: .4, max_tokens: 1200 })
    let raw = ''
    for await (const c of it) { const t = c.choices[0]?.delta?.content; if (t) { raw += t; onTexto(textoVisivel(raw)) } }
    return { ...parseReply(raw, d), fontes }
  }
  if (mode === 'local') {
    const e = await loadLocal(onProg)
    const semPensar = /qwen3/i.test(llmModel()) ? { extra_body: { enable_thinking: false } } : {}
    const r = await e.chat.completions.create({ ...semPensar, messages: [{ role: 'system', content: SYSTEM(d, 'json', notas) }, ...msgs], temperature: .3, max_tokens: 1200,
      response_format: { type: 'json_object', schema: JSON.stringify(REPLY_SCHEMA) } })
      .catch(() => e.chat.completions.create({ ...semPensar, messages: [{ role: 'system', content: SYSTEM(d, 'texto', notas) }, ...msgs], temperature: .4, max_tokens: 1200 }))
    return { ...parseReply(r.choices[0]?.message.content ?? '', d), fontes }
  }
  if (mode === 'pc') {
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
    const off = onTexto && c.onPedaco ? c.onPedaco(p => { parcial += p; onTexto(textoVisivel(parcial)) }) : undefined
    let raw: string
    try { raw = await c.conversar([{ role: 'system', content: SYSTEM(d, 'texto', notas) }, ...msgs], { maxTokens: 900, aosPoucos: !!onTexto }) } finally { off?.() }
    return { ...parseReply(raw, d), fontes }
  }
  throw new Error('Cérebro grande desligado')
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
