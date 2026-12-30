/*
 * Quem responde: as regras (na hora, com números exatos) ou o cérebro grande (entende qualquer pedido, mas demora e erra conta).
 * Regra geral: se a frase inteira é um pedido que as regras conhecem ("o que está atrasado?"), elas respondem.
 * Se sobra assunto ("o que falta no relatório de OTIF?"), vai para o cérebro.
 */
import type { Data } from './types'
import { coberta, type KaiReply } from './kai'
import { conceito } from './glossario'
import { contextoPara, respostaCitacao, respostaDaAjuda } from './cerebroContexto'
import { fraseAcoes, prepararAcao } from './cerebroAcoes'
import { cleanActions } from './llm'

/** pedidos que só as regras sabem fazer direito (abrem telas, somam gastos, encaixam horários) */
const SO_REGRAS = new Set(['planejar_dia', 'numeros', 'fim_dia', 'jogo', 'recibo', 'tema', 'foco', 'reuniao', 'gasto', 'gastos', 'melhor_hora', 'lembrete', 'formula', 'buscar'])
const PERGUNTA = /^(por ?que|porque|como|o ?que|qual|quais|quem|quando|onde|quant[ao]s?|explica|explique|me (ajuda|explica|ensina|conta|fala|diz)|traduz|traduza|resum[ae]|escrev[ae]|reescrev[ae]|corrig[ei]|corrija|d[aá] (ideias?|pra|para)|tem como|sugere|sugira|compare|analis[ae]|voc[eê] (acha|sabe|pode|consegue)|ser[aá] que|cad[eê])\b/i

export function precisaDoCerebro(r: KaiReply, pedido: string, comArquivo = false): boolean {
  if (comArquivo || r.naoEntendi) return true
  const p = pedido.trim(), inteira = coberta(p, r.intent ?? '')
  if (r.ml && (r.confianca ?? 0) < .8 && !inteira) return true
  if (SO_REGRAS.has(r.intent ?? '')) return false
  // as regras já prepararam a ação certa; só desconfia quando a frase é uma pergunta sobre outra coisa
  if (r.acoes.length) return !inteira && (PERGUNTA.test(p) || /\?\s*$/.test(p))
  return !inteira
}

/** Respostas que o app dá sozinho quando as regras não bastam: dúvida de uso (Central de ajuda) ou uma ação já toda definida. */
export function respostaDoApp(d: Data, pedido: string, r: KaiReply, now = new Date()): KaiReply | null {
  // "bota o relatório como urgente": as regras leem "bota" como criar, mas é mudar uma tarefa que já existe
  const muda = r.intent === 'criar' && /\bcomo (urgente|prioridade|prioridade (alta|m[ée]dia|baixa)|feit[ao])\b|\b(em andamento|em revis[ãa]o)\b/i.test(pedido)
  if (r.acoes.length && !r.ml && !muda || SO_REGRAS.has(r.intent ?? '')) return null
  const ajuda = respostaDaAjuda(pedido)
  if (ajuda) return { texto: ajuda, acoes: [], intent: 'ajuda' }
  const def = conceito(pedido); if (def) return { texto: def, acoes: [], intent: 'conceito' }
  if (!muda && !precisaDoCerebro(r, pedido)) return null
  const achei = respostaCitacao(d, pedido, now); if (achei) return { texto: achei, acoes: [], intent: 'citacao' }
  const refs = contextoPara(d, pedido, now).refs, pronta = prepararAcao(d, pedido, refs, now)?.pronta
  const acoes = pronta ? cleanActions(pronta, d, refs) : []
  return acoes.length ? { texto: fraseAcoes(d, acoes), acoes, intent: 'acao' } : null
}
