/*
 * Leitura do texto de um aviso (toast): separa o ícone do texto e decide o tom, para o cartão
 * de components/Barra.tsx. Quem chama toast() continua escrevendo uma frase só.
 */
import { nomeIcone } from './comIcones'
import type { AvisoKai } from './avisoKai'

/** Título curto e ícone de linha para avisos que merecem destaque (Kai, lembretes, resumo do dia). */
export interface AvisoExtra { titulo: string; icone: string }
export interface AvisoLido { texto: string; tom: 'ok' | 'erro' | 'neutro'; icone?: string; emoji?: string }

export const TITULO_KAI: Record<AvisoKai['tipo'], AvisoExtra> = {
  evento: { titulo: 'Compromisso chegando', icone: 'calendar' },
  prazo: { titulo: 'Entregas do dia', icone: 'flag' },
  atraso: { titulo: 'Entregas atrasadas', icone: 'alarm-clock' },
  brecha: { titulo: 'Tempo livre', icone: 'clock' },
  fim: { titulo: 'Fim do dia', icone: 'bed' },
  ritmo: { titulo: 'Bom ritmo', icone: 'flame' },
  maratona: { titulo: 'Reuniões seguidas', icone: 'calendar-range' },
  pausa: { titulo: 'Pausa', icone: 'droplet' },
  saida: { titulo: 'Deslocamento', icone: 'car' },
}

const ERRO = /^(não |erro|falhou|⚠)|\b(inválid[oa]|indisponível|errada|grande demais|vazio)\b|não (consegui|deu|respondeu|batem|suporta|roda|informa)\b|negada/i
const FEITO = /[a-zà-ú]{2}(ad|íd|id)[oa]s?\b|\b(pront[oa]|(des|re)?feit[oa]s?|salv[oa]s?|cheg(ou|aram)|cri(ei|ou))\b/i
const PICTO = '\\p{Extended_Pictographic}[\\uFE0F\\u200D\\p{Extended_Pictographic}]*'
const COMECO = new RegExp(`^(${PICTO})\\s*`, 'u')
const FIM = new RegExp(`\\s*(${PICTO}|[✓↶↷])$`, 'u')

export function lerAviso(msg: string, extra?: AvisoExtra): AvisoLido {
  const tom = ERRO.test(msg) ? 'erro' : FEITO.test(msg) || /✓$/.test(msg) ? 'ok' : 'neutro'
  // aviso com título: o texto é uma fala da Kai e fica como ela escreveu
  if (extra) return { texto: msg, tom: 'neutro', icone: extra.icone }
  const ini = COMECO.exec(msg), fim = FIM.exec(msg)
  let texto = msg
  if (ini) texto = texto.slice(ini[0].length)
  if (fim && fim.index > 0) texto = texto.replace(FIM, '')
  if (!texto) return { texto: msg, tom, icone: 'info' }
  const emoji = ini?.[1]
  if (emoji) return nomeIcone(emoji) ? { texto, tom, icone: nomeIcone(emoji) } : { texto, tom, emoji }
  return { texto, tom, icone: tom === 'erro' ? 'triangle-alert' : tom === 'ok' ? 'check' : 'info' }
}

/** Tempo na tela: o bastante para ler, e mais quando há um botão para decidir. */
export const tempoAviso = (msg: string, comBotao: boolean) =>
  Math.min(comBotao ? 16000 : 12000, Math.max(comBotao ? 8000 : 3500, msg.length * 75))
