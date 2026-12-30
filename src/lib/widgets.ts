import type { WidgetCfg, WidgetTipo } from './types'

/*
 * Widgets da área de trabalho (só no app do PC): cada um vira uma janelinha transparente, fixa na área de trabalho
 * (não fica por cima dos outros apps), que dá para arrastar e redimensionar. A configuração fica nos Ajustes do app;
 * a posição de cada janela fica no próprio PC.
 */
export const TIPOS: { tipo: WidgetTipo; nome: string; icon: string; desc: string }[] = [
  { tipo: 'recibo', nome: 'Recibo do dia', icon: '🧾', desc: 'A impressorinha com o resumo do seu dia' },
  { tipo: 'relogio', nome: 'Relógio', icon: '🕰️', desc: 'Hora e data grandes, com a fonte e a cor que você quiser' },
  { tipo: 'fotos', nome: 'Fotos', icon: '🖼️', desc: 'Passa as fotos de uma pasta do PC' },
  { tipo: 'agenda', nome: 'Agenda de hoje', icon: '📅', desc: 'Compromissos e entregas do dia' },
  { tipo: 'frase', nome: 'Frase', icon: '💬', desc: 'Um recado seu, ou uma frase diferente por dia' },
  { tipo: 'contagem', nome: 'Contagem regressiva', icon: '⏳', desc: 'Quantos dias faltam para uma data' },
  { tipo: 'notas', nome: 'Anotações', icon: '📝', desc: 'Um bloquinho para escrever direto na área de trabalho' },
  { tipo: 'mes', nome: 'Calendário do mês', icon: '🗓️', desc: 'O mês inteiro, com os dias que têm compromisso' },
  { tipo: 'tarefas', nome: 'Pendências', icon: '✅', desc: 'Entregas de hoje e as atrasadas' },
  { tipo: 'foco', nome: 'Foco', icon: '⏱️', desc: 'O cronômetro de foco que está rodando e a tarefa' },
  { tipo: 'reunioes', nome: 'Próximas reuniões', icon: '👥', desc: 'As próximas reuniões, com quanto tempo falta' },
  { tipo: 'progresso', nome: 'Progresso', icon: '📊', desc: 'Quanto já passou do dia, da semana, do mês e do ano' },
]

export const FONTES: { id: string; nome: string; css: string }[] = [
  { id: 'sora', nome: 'Sora', css: 'var(--f-titulo)' },
  { id: 'figtree', nome: 'Figtree', css: 'var(--f-texto)' },
  { id: 'mono', nome: 'Mono', css: 'var(--f-mono)' },
  { id: 'segoe', nome: 'Segoe UI', css: "'Segoe UI', system-ui, sans-serif" },
  { id: 'fina', nome: 'Fina', css: "'Segoe UI Light', 'Segoe UI', system-ui, sans-serif" },
  { id: 'arredondada', nome: 'Arredondada', css: "'Nunito', 'Segoe UI Rounded', 'Arial Rounded MT Bold', 'Segoe UI', sans-serif" },
  { id: 'classica', nome: 'Clássica (serifa)', css: "Georgia, 'Times New Roman', serif" },
  { id: 'cursiva', nome: 'Cursiva', css: "'Segoe Script', 'Brush Script MT', cursive" },
]
export const fonteCss = (id?: string) => (FONTES.find(f => f.id === id) ?? FONTES[0]).css

export const CORES = ['#ffffff', '#f5efe6', '#ffd166', '#ff8fab', '#c9a7ff', '#7fd8e8', '#8ee3a5', '#1d1d1f']

const uid = () => Math.random().toString(36).slice(2, 9)
export function novoWidget(tipo: WidgetTipo): WidgetCfg {
  const base: WidgetCfg = { id: `w-${tipo}-${uid()}`, tipo, ativo: true, fonte: 'sora', cor: '#ffffff', fundo: 'vidro', corFundo: '#101820', tamanho: 100 }
  if (tipo === 'relogio') return { ...base, fundo: 'nenhum', seg: false, h12: false, data: true, fonte: 'fina' }
  if (tipo === 'fotos') return { ...base, intervalo: 30 }
  if (tipo === 'contagem') return { ...base, titulo: 'Férias', alvo: '' }
  if (tipo === 'frase') return { ...base, texto: '' }
  if (tipo === 'notas') return { ...base, texto: '', fundo: 'solido', corFundo: '#fff3b0', cor: '#3a2f12', fonte: 'arredondada' }
  if (tipo === 'recibo') return { ...base, fundo: 'nenhum' }
  return base
}

/** liga o recibo na área de trabalho (cria se ainda não existe; é um só) */
export const ligarRecibo = (ws: WidgetCfg[]): WidgetCfg[] => ws.some(w => w.tipo === 'recibo') ? ws.map(w => w.tipo === 'recibo' ? { ...w, ativo: true } : w) : [...ws, novoWidget('recibo')]

const FRASES = ['Um passo de cada vez.', 'Feito é melhor que perfeito.', 'Respira. Você está indo bem.', 'Pequenos avanços contam.', 'Hoje vai ser leve.', 'Foco no que importa agora.', 'Bebe água e segue o baile.']
export const fraseDoDia = (d = new Date()) => FRASES[(d.getFullYear() * 372 + d.getMonth() * 31 + d.getDate()) % FRASES.length]

/** dias até a data (0 = hoje; negativo = já passou) */
export function diasAte(alvo?: string, hoje = new Date()): number | null {
  if (!alvo || !/^\d{4}-\d{2}-\d{2}$/.test(alvo)) return null
  const a = new Date(alvo + 'T00:00'), h = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate())
  return Math.round((a.getTime() - h.getTime()) / 864e5)
}

/** tamanho da janela de cada tipo (px), usado no tamanho P/M/G da tela Widgets */
export const TAMANHOS: Record<WidgetTipo, [number, number]> = {
  relogio: [420, 200], fotos: [340, 260], agenda: [320, 340], frase: [360, 150], contagem: [260, 170],
  notas: [300, 300], mes: [320, 320], tarefas: [320, 340], progresso: [300, 230], foco: [280, 200], reunioes: [320, 320], recibo: [340, 560],
}
export const ESCALAS = [{ id: 'P', k: .75 }, { id: 'M', k: 1 }, { id: 'G', k: 1.35 }] as const

/** porcentagem que já passou do dia, da semana, do mês e do ano */
export function progresso(agora = new Date(), inicioSemana = 1) {
  const y = agora.getFullYear(), m = agora.getMonth(), d = agora.getDate()
  const dia = (agora.getTime() - new Date(y, m, d).getTime()) / 864e5
  const dsem = (agora.getDay() - inicioSemana + 7) % 7
  const mesTotal = new Date(y, m + 1, 0).getDate()
  const ano0 = new Date(y, 0, 1).getTime(), ano1 = new Date(y + 1, 0, 1).getTime()
  const pct = (x: number) => Math.max(0, Math.min(100, Math.round(x * 100)))
  return { dia: pct(dia), semana: pct((dsem + dia) / 7), mes: pct((d - 1 + dia) / mesTotal), ano: pct((agora.getTime() - ano0) / (ano1 - ano0)) }
}
