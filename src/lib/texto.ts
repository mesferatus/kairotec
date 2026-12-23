/** Ajudas de texto: quebrar uma entrega em passos e ajustar o tamanho da resposta. */


/** Sugestão de passos para começar uma tarefa grande. */
export function splitSteps(title: string): string[] {
  const t = title.toLowerCase()
  if (/relat[óo]rio|report|apresenta/.test(t)) return ['Juntar os números', 'Escrever o rascunho (15 min)', 'Revisar e formatar', 'Enviar']
  if (/painel|dashboard|bi\b|power ?bi/.test(t)) return ['Definir 3 perguntas que o painel responde', 'Pegar os dados', 'Fazer o primeiro gráfico', 'Ajustar e publicar']
  if (/planilha|excel|base/.test(t)) return ['Abrir e entender a planilha', 'Limpar os dados', 'Fazer as contas', 'Conferir e salvar']
  if (/reuni|alinhar|conversar|ligar/.test(t)) return ['Anotar a pauta (3 itens)', 'Marcar horário', 'Fazer a conversa', 'Registrar o combinado']
  return ['Primeiro passo de 10 minutos', 'Parte principal', 'Revisar', 'Finalizar e marcar como feito']
}

/* ---------- estilo das respostas da Kai ---------- */

/** Tira a marcação (para a voz não ler "asterisco"). */
export function semMarcacao(s: string): string {
  return s.replace(/```[\s\S]*?```/g, ' ').replace(/^\s*#{1,6}\s+/gm, '').replace(/^\s*>\s?/gm, '').replace(/^\s*\|?\s*:?-{2,}.*$/gm, '')
    .replace(/\*\*([^*]+)\*\*|__([^_]+)__/g, '$1$2').replace(/~~([^~]+)~~/g, '$1').replace(/\*([^*\s][^*]*)\*/g, '$1').replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\|/g, ' ').replace(/^\s*([-*•·])\s+/gm, '')
}


export function styleReply(text: string, estilo?: 'curto' | 'normal' | 'detalhado'): string {
  if (estilo !== 'curto') return text
  const lines = text.split('\n').filter(l => l.trim())
  if (lines.length <= 2) return text.split(/(?<=[.!?])\s+/).slice(0, 2).join(' ')
  // mantém o título e até 4 itens de lista
  const head = lines[0], items = lines.slice(1).filter(l => /^\s*([-•·]|\d+[.)])/.test(l)).slice(0, 4)
  return [head, ...(items.length ? items : lines.slice(1, 3))].join('\n') + (lines.length > 5 ? '\n…' : '')
}

/** Personalidade escolhida da Kai: animada (mais energia), calma (mais suave) ou direta (sem rodeios nem emoji). */
export function personaReply(text: string, persona?: 'animada' | 'calma' | 'direta'): string {
  if (!persona) return text
  if (persona === 'direta') return text.replace(/^(uhuu+|oba+|eba+|combinado|prontinho|claro|perfeito)[!.,]*\s*/i, '').replace(/\s*\p{Extended_Pictographic}\uFE0F?/gu, '').replace(/!+/g, '.').replace(/\.{2,}/g, '.').replace(/^\s+/, '')
  if (persona === 'calma') return text.replace(/!{2,}/g, '.').replace(/!(?=\s|$)/g, '.').replace(/(\p{Extended_Pictographic}\uFE0F?\s*){2,}/gu, m => m.trim().split(/\s+/)[0] + ' ')
  // animada
  const ini = ['Bora! ', 'Oba! ', 'Vamos lá! ', ''][text.length % 4]
  return (/^(oi|uhuu|oba|bora|vamos)/i.test(text) ? '' : ini) + text.replace(/\.(\s*)$/, '!$1')
}

/** O que a pessoa escreveu mexe com a carinha da Kai: elogio → apaixonada, atraso/cansaço → preocupada, bronca → assustada. */
export function sentimento(text: string): 'love' | 'sad' | 'wow' | undefined {
  const n = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  if (/\b(droga|merda|odeio|que saco|aff+|porcaria|burra|inutil)\b/.test(n)) return 'wow'
  if (/\b(atrasad\w*|estressad\w*|cansad\w*|exaust\w*|preocupad\w*|triste|ansios\w*|nao vou conseguir|socorro|sobrecarregad\w*|desanimad\w*)\b/.test(n)) return 'sad'
  if (/\b(obrigad\w*|valeu|amei|amo voce|te amo|perfeit\w*|otim\w*|incrivel|maravilhos\w*|parabens|linda|fofa|arrasou|mandou bem|genial)\b|❤|💛|😍|🥰/.test(n)) return 'love'
}

/* ---------- conquistas ---------- */
