/*
 * Conversa com a Kai guardada no aparelho: continua lá quando você sai da tela, fecha a janelinha ou reabre o app.
 * A tela da Kai e a conversa flutuante leem a MESMA conversa.
 */
import { useSyncExternalStore } from 'react'
import type { Action } from './ai'
import type { KaiReply } from './kai'

export type Msg = {
  role: 'user' | 'assistant'; content: string; acoes?: Action[]; applied?: boolean; sugestoes?: KaiReply['sugestoes']; pergunta?: string; intent?: string
  ml?: boolean; voto?: 'bom' | 'ruim'; cerebro?: string
  /** o que foi mandado para o cérebro nesta resposta */
  usou?: string
  /** resposta do cérebro ainda chegando (palavra por palavra) */
  escrevendo?: boolean
  /** arquivo que veio junto (Excel, PDF, texto): nome + texto lido */
  anexo?: { nome: string; texto: string }
  at?: string
  grafico?: KaiReply['grafico']
}

const CHAVE = 'kairotec:kai-conversa'
const MAX = 80
let msgs: Msg[] = ler()
const ouvintes = new Set<() => void>()
let salvar: ReturnType<typeof setTimeout> | undefined

function ler(): Msg[] {
  try { const v = JSON.parse(localStorage.getItem(CHAVE) || '[]'); return Array.isArray(v) ? v.map((m: Msg) => ({ ...m, escrevendo: undefined })) : [] } catch { return [] }
}
function gravar() {
  clearTimeout(salvar)
  salvar = setTimeout(() => {
    // anexos grandes não vão para o armazenamento (só o nome)
    const leve = msgs.filter(m => !m.escrevendo).slice(-MAX).map(m => m.anexo && m.anexo.texto.length > 4000 ? { ...m, anexo: { nome: m.anexo.nome, texto: m.anexo.texto.slice(0, 4000) } } : m)
    try { localStorage.setItem(CHAVE, JSON.stringify(leve)) } catch { /* cheio: fica só na memória */ }
  }, 300)
}

export const conversa = () => msgs
export function setConversa(f: Msg[] | ((m: Msg[]) => Msg[])) {
  msgs = (typeof f === 'function' ? f(msgs) : f).slice(-MAX)
  gravar(); ouvintes.forEach(o => o())
}
const sub = (o: () => void) => { ouvintes.add(o); return () => { ouvintes.delete(o) } }
export function useConversa(): [Msg[], typeof setConversa] {
  return [useSyncExternalStore(sub, conversa), setConversa]
}

/**
 * Resumo curto de uma conversa (sem precisar do cérebro): os assuntos que você puxou.
 * Fica em settings.kaiMemorias e entra no contexto do cérebro nas próximas conversas.
 */
export function resumoSimples(ms: Msg[], agora = new Date()): string | null {
  const perguntas = ms.filter(m => m.role === 'user' && m.content.trim()).map(m => m.content.trim().replace(/\s+/g, ' '))
  if (!perguntas.length) return null
  const dia = agora.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
  const itens = [...new Set(perguntas)].slice(-6).map(p => p.length > 90 ? p.slice(0, 87) + '…' : p)
  const feitas = ms.filter(m => m.applied && m.acoes?.length).length
  return `${dia}: você falou sobre ${itens.map(i => `“${i}”`).join('; ')}${feitas ? ` (e aprovou ${feitas} ${feitas === 1 ? 'ação' : 'ações'})` : ''}`
}

/** Pergunta vinda de fora da conversa (texto selecionado, botão "Perguntar à Kai"): abre a conversa e envia. */
let pendente: string | undefined
export function pedirKai(texto: string) {
  pendente = texto
  window.dispatchEvent(new CustomEvent('kairotec:kai-perguntar'))
  if (!document.querySelector('.ai-chat')) window.dispatchEvent(new CustomEvent('kairotec:ir', { detail: 'kai-conversa' }))
}
export const pegarPendente = () => { const p = pendente; pendente = undefined; return p }

/** Arquivo vindo de fora (Compartilhar → Kairotec no celular): abre a conversa já com ele anexado. */
let arquivoPendente: File | undefined
export function mandarArquivoKai(f: File) {
  arquivoPendente = f
  window.dispatchEvent(new CustomEvent('kairotec:kai-arquivo'))
  if (!document.querySelector('.ai-chat')) window.dispatchEvent(new CustomEvent('kairotec:ir', { detail: 'kai-conversa' }))
}
export const pegarArquivo = () => { const f = arquivoPendente; arquivoPendente = undefined; return f }
