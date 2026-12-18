/*
 * Ajudas da Kai que funcionam sem o cérebro grande:
 *  • ata de reunião → tarefas (cada linha de ação vira uma tarefa, com prazo se tiver data)
 *  • tarefas duplicadas ou muito parecidas
 *  • pauta de reunião de um projeto
 *  • perguntas que você mais faz (atalhos de um toque)
 */
import type { Data, Task } from './types'
import type { Action } from './ai'
import { parseQuick } from './parse'
import { iso } from './date'

const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const palavras = (s: string) => new Set(semAcento(s).replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w.length > 2))

/** Linhas de uma ata que parecem ação: marcadores, "[ ]", "ação:", "responsável", "até dia…". */
const ACAO = /^\s*(?:[-*•·]|\d+[.)]|\[ ?\])\s+|^\s*(?:a[çc][ãa]o|acao|todo|pend[êe]ncia|encaminhamento)s?\s*[:-]\s*/i
const VERBO = /^\s*(?:enviar|mandar|fazer|criar|revisar|atualizar|ligar|marcar|agendar|levantar|verificar|conferir|preparar|alinhar|validar|cobrar|definir|analisar|montar|corrigir|finalizar|apresentar|organizar|solicitar|abrir|fechar|checar|compartilhar)\b/i

export function tarefasDaAta(texto: string, d: Data, now = new Date()): Action[] {
  const out: Action[] = [], vistos = new Set<string>()
  for (const bruta of texto.split(/\r?\n/)) {
    const linha = bruta.trim(); if (linha.length < 6 || /^#/.test(linha)) continue
    if (!ACAO.test(linha) && !VERBO.test(linha)) continue
    let t = linha.replace(ACAO, '').replace(/^\[x\]\s*/i, '').trim()
    // "Responsável: Ana" / "(Ana)" vai para o fim do título, não some
    t = t.replace(/\s*[-–—]\s*resp(?:ons[áa]vel)?\.?\s*:\s*/i, ' · ').replace(/\s+/g, ' ')
    if (t.length < 4 || /^\[x\]/i.test(linha.replace(/^\s*[-*•·]\s*/, ''))) continue
    const p = parseQuick(t.replace(/\bat[ée]\s+(?=\d)/i, ''), d.projects, now)
    const titulo = (p.title || t).replace(/[.;]+$/, '').slice(0, 140)
    const k = semAcento(titulo); if (vistos.has(k)) continue; vistos.add(k)
    out.push({ tipo: 'criar_tarefa', titulo, ...(p.date ? { prazo: p.date } : {}), ...(p.priority ? { prioridade: p.priority } : {}) })
    if (out.length >= 25) break
  }
  return out
}

/** Pares de tarefas abertas com títulos muito parecidos (≥ 70% das palavras em comum). */
export function duplicadas(tasks: Task[]): [Task, Task][] {
  const ab = tasks.filter(t => t.status !== 'done').map(t => ({ t, w: palavras(t.title) })).filter(x => x.w.size)
  const out: [Task, Task][] = []
  for (let i = 0; i < ab.length; i++) for (let j = i + 1; j < ab.length; j++) {
    const a = ab[i].w, b = ab[j].w
    const comum = [...a].filter(w => b.has(w)).length
    if (comum / Math.max(a.size, b.size) >= .7) out.push([ab[i].t, ab[j].t])
    if (out.length >= 10) return out
  }
  return out
}

/** Pauta de reunião de um projeto (markdown): atrasadas, desta semana, em andamento, sem prazo. */
export function pautaDoProjeto(d: Data, nome: string, now = new Date()): string | null {
  const alvo = semAcento(nome).trim()
  const p = d.projects.find(x => semAcento(x.name) === alvo) ?? d.projects.find(x => alvo && (semAcento(x.name).includes(alvo) || alvo.includes(semAcento(x.name))))
  if (!p) return null
  const hoje = iso(now), em7 = iso(new Date(now.getTime() + 7 * 864e5))
  const ab = d.tasks.filter(t => t.projectId === p.id && t.status !== 'done')
  const fmt = (t: Task) => `- ${t.title}${t.due ? ` (${t.due.slice(8, 10)}/${t.due.slice(5, 7)})` : ''}`
  const grupos: [string, Task[]][] = [
    ['⚠️ Atrasadas', ab.filter(t => t.due && t.due < hoje)],
    ['📅 Vencem nesta semana', ab.filter(t => t.due && t.due >= hoje && t.due <= em7)],
    ['🔄 Em andamento', ab.filter(t => t.status === 'doing' && !(t.due && t.due <= em7))],
    ['❔ Sem prazo', ab.filter(t => !t.due)],
  ]
  const feitas = d.tasks.filter(t => t.projectId === p.id && t.doneAt && t.doneAt >= iso(new Date(now.getTime() - 7 * 864e5)))
  const corpo = grupos.filter(([, xs]) => xs.length).map(([h, xs]) => `### ${h}\n${xs.slice(0, 8).map(fmt).join('\n')}`).join('\n\n')
  return `## Pauta · ${p.name}\n\n${feitas.length ? `### ✅ Feito na última semana\n${feitas.slice(0, 6).map(t => `- ${t.title}`).join('\n')}\n\n` : ''}${corpo || '_Nenhuma tarefa aberta neste projeto._'}\n\n### 🗣️ Decisões e próximos passos\n- \n`
}

/** As perguntas que você mais repete (para virar atalho). */
export function frequentes(frases: string[], n = 4): string[] {
  const conta = new Map<string, { n: number; f: string }>()
  for (const f of frases) {
    const k = semAcento(f).replace(/[^a-z0-9 ]/g, '').trim(); if (k.length < 4 || k.split(' ').length > 9) continue
    const c = conta.get(k); conta.set(k, { n: (c?.n ?? 0) + 1, f: c?.f ?? f.trim() })
  }
  return [...conta.values()].filter(c => c.n >= 2).sort((a, b) => b.n - a.n).slice(0, n).map(c => c.f)
}

/** Resumo sem o cérebro: escolhe as frases com as palavras que mais se repetem no texto (até 3), na ordem original. */
export function resumoLocal(texto: string, n = 3): string {
  const frases = texto.replace(/\s+/g, ' ').split(/(?<=[.!?;])\s+(?=[A-ZÀ-Ú0-9"“])/).map(f => f.trim()).filter(f => f.length > 15)
  if (frases.length <= n) return `**Resumo:** ${frases.join(' ') || texto.trim().slice(0, 300)}`
  const freq = new Map<string, number>()
  for (const w of palavras(texto)) freq.set(w, 0)
  for (const w of semAcento(texto).replace(/[^a-z0-9 ]/g, ' ').split(/\s+/)) if (freq.has(w)) freq.set(w, freq.get(w)! + 1)
  const nota = frases.map((f, i) => ({ f, i, s: [...palavras(f)].reduce((a, w) => a + (freq.get(w) ?? 0), 0) / Math.sqrt(palavras(f).size || 1) + (i === 0 ? 1 : 0) }))
  const top = nota.sort((a, b) => b.s - a.s).slice(0, n).sort((a, b) => a.i - b.i)
  return `**Resumo** (${frases.length} frases → ${n}):\n\n${top.map(x => `- ${x.f}`).join('\n')}\n\n_Com o cérebro ligado o resumo fica mais esperto._`
}
