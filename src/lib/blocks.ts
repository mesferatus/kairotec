/*
 * Conversão entre blocos (editor estilo Notion) e Markdown (como a nota é guardada).
 * Guardar em Markdown mantém backup, Excel e backlinks funcionando.
 */
export type BType = 'p' | 'h1' | 'h2' | 'h3' | 'bullet' | 'number' | 'todo' | 'quote' | 'callout' | 'divider' | 'code' | 'toggle' | 'image' | 'page' | 'database' | 'dbview' | 'columns'
export interface Block { id: string; type: BType; text: string; checked?: boolean; icon?: string; open?: boolean; body?: string; cols?: string[] }

let n = 0
const bid = () => `b${Date.now().toString(36)}${(n++).toString(36)}`

export function mdToBlocks(md: string): Block[] {
  const out: Block[] = []
  const lines = md.replace(/\r/g, '').split('\n')
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]
    if (l.trim() === ':::colunas') {
      const cols: string[][] = [[]]
      i++
      while (i < lines.length && lines[i].trim() !== ':::') { if (lines[i].trim() === ':::coluna') cols.push([]); else cols[cols.length - 1].push(lines[i]); i++ }
      out.push({ id: bid(), type: 'columns', text: '', cols: cols.map(c => c.join('\n')) })
      continue
    }
    if (l.startsWith('```')) {
      const code: string[] = []
      i++
      while (i < lines.length && !lines[i].startsWith('```')) code.push(lines[i++])
      out.push({ id: bid(), type: 'code', text: code.join('\n') })
      continue
    }
    let m: RegExpMatchArray | null
    if (!l.trim()) continue
    if ((m = l.match(/^<details( open)?><summary>(.*)<\/summary>$/))) {
      const body: string[] = []
      i++
      while (i < lines.length && lines[i] !== '</details>') body.push(lines[i++])
      out.push({ id: bid(), type: 'toggle', text: m[2], open: !!m[1], body: body.join('\n') })
    } else if ((m = l.match(/^!\[([^\]]*)\]\((.+)\)$/))) out.push({ id: bid(), type: 'image', text: m[2], body: m[1] })
    else if ((m = l.match(/^@banco\(([\w-]+)\)$/))) out.push({ id: bid(), type: 'dbview', text: m[1] })
    else if ((m = l.match(/^### (.*)/))) out.push({ id: bid(), type: 'h3', text: m[1] })
    else if ((m = l.match(/^## (.*)/))) out.push({ id: bid(), type: 'h2', text: m[1] })
    else if ((m = l.match(/^# (.*)/))) out.push({ id: bid(), type: 'h1', text: m[1] })
    else if ((m = l.match(/^\s*- \[( |x)\] ?(.*)/))) out.push({ id: bid(), type: 'todo', text: m[2], checked: m[1] === 'x' })
    else if ((m = l.match(/^\s*[-*] (.*)/))) out.push({ id: bid(), type: 'bullet', text: m[1] })
    else if ((m = l.match(/^\s*\d+\. (.*)/))) out.push({ id: bid(), type: 'number', text: m[1] })
    else if ((m = l.match(/^> (\p{Extended_Pictographic}️?) (.*)/u))) out.push({ id: bid(), type: 'callout', icon: m[1], text: m[2] })
    else if ((m = l.match(/^> ?(.*)/))) out.push({ id: bid(), type: 'quote', text: m[1] })
    else if (/^(-{3,}|\*{3,})$/.test(l.trim())) out.push({ id: bid(), type: 'divider', text: '' })
    else out.push({ id: bid(), type: 'p', text: l })
  }
  return out.length ? out : [{ id: bid(), type: 'p', text: '' }]
}

export function blocksToMd(bs: Block[]): string {
  let num = 0
  return bs.map((b, i) => {
    num = b.type === 'number' ? (bs[i - 1]?.type === 'number' ? num + 1 : 1) : 0
    switch (b.type) {
      case 'h1': return `# ${b.text}`
      case 'h2': return `## ${b.text}`
      case 'h3': return `### ${b.text}`
      case 'bullet': return `- ${b.text}`
      case 'number': return `${num}. ${b.text}`
      case 'todo': return `- [${b.checked ? 'x' : ' '}] ${b.text}`
      case 'quote': return `> ${b.text}`
      case 'callout': return `> ${b.icon ?? '💡'} ${b.text}`
      case 'divider': return '---'
      case 'columns': return ':::colunas\n' + (b.cols ?? ['', '']).join('\n:::coluna\n') + '\n:::'
      case 'dbview': return `@banco(${b.text})`
      case 'image': return `![${b.body ?? ''}](${b.text})`
      case 'code': return '```\n' + b.text + '\n```'
      case 'toggle': return `<details${b.open ? ' open' : ''}><summary>${b.text}</summary>\n${b.body ?? ''}\n</details>`
      default: return b.text
    }
  }).join('\n')
}

/** Atalhos de Markdown digitados no início do bloco: "# ", "- ", "[] "… */
export function shortcut(text: string): { type: BType; text: string; checked?: boolean } | null {
  const rules: [RegExp, BType][] = [[/^# $/, 'h1'], [/^## $/, 'h2'], [/^### $/, 'h3'], [/^[-*] $/, 'bullet'], [/^1\. $/, 'number'], [/^\[\] $/, 'todo'], [/^> $/, 'quote'], [/^---$/, 'divider'], [/^```$/, 'code']]
  for (const [re, type] of rules) if (re.test(text)) return { type, text: '' }
  return null
}

export const TEMPLATES: { id: string; name: string; icon: string; cover?: string; body: string }[] = [
  { id: 'reuniao', name: 'Ata de reunião', icon: '🗓️', cover: 'nuvens', body: '> 📍 Data, participantes e objetivo\n## Pauta\n- \n## Decisões\n- \n## Próximos passos\n- [ ] ' },
  { id: 'um-a-um', name: '1:1 com gestor', icon: '🤝', cover: 'cafe', body: '> 🤝 Data e com quem\n## Como estou\n- \n## Conquistas desde a última\n- \n## Onde preciso de ajuda\n- \n## Combinados\n- [ ] ' },
  { id: 'relatorio', name: 'Relatório', icon: '📑', cover: 'nuvens', body: '> 📑 Período, área e para quem\n## Resumo\n\n## Números\n| Indicador | Meta | Real |\n|---|---|---|\n|  |  |  |\n## Destaques\n- \n## Riscos e pontos de atenção\n- \n## Próximos passos\n- [ ] ' },
  { id: 'checklist', name: 'Checklist', icon: '☑️', cover: 'jardim', body: '> ☑️ Para que serve esta lista\n## Antes\n- [ ] \n## Durante\n- [ ] \n## Depois\n- [ ] ' },
  { id: 'projeto', name: 'Projeto', icon: '🎯', cover: 'jardim', body: '> 🎯 Objetivo do projeto em uma frase\n## Escopo\n- \n## Entregas\n- [ ] \n## Riscos\n- \n## Links\n- ' },
  { id: 'diario', name: 'Diário', icon: '🌸', cover: 'coracoes', body: '## Como estou hoje\n\n## 3 prioridades\n1. \n2. \n3. \n## Gratidão\n- ' },
  { id: 'bi', name: 'Especificação de BI', icon: '📊', cover: 'cafe', body: '> 📊 Pergunta de negócio que o painel responde\n## Fontes de dados\n- \n## Medidas (DAX)\n```\nMedida = \n```\n## Visuais\n- \n## Validação\n- [ ] Conferir números com a área' },
  { id: 'semana', name: 'Revisão semanal', icon: '🔁', cover: 'nuvens', body: '## ✅ O que deu certo\n- \n## 🧱 O que travou\n- \n## ➡️ Próxima semana\n- [ ] \n## 🌱 Uma coisa para melhorar\n- ' },
  { id: 'viagem', name: 'Checklist de viagem', icon: '🧳', cover: 'jardim', body: '> ✈️ Destino, datas e reservas\n## Documentos\n- [ ] RG / passaporte\n- [ ] Passagens\n- [ ] Reserva\n## Mala\n- [ ] Roupas\n- [ ] Carregador\n- [ ] Remédios\n## Antes de sair\n- [ ] Desligar o gás\n- [ ] Regar as plantas' },
  { id: 'okr', name: 'Metas do trimestre', icon: '🚀', cover: 'estrelas', body: '> 🎯 Objetivo inspirador em uma frase\n## Resultados-chave\n- [ ] KR1: \n- [ ] KR2: \n- [ ] KR3: \n## Iniciativas\n- \n## Check-in mensal\n- ' },
  { id: 'compras', name: 'Lista de compras', icon: '🛒', cover: 'coracoes', body: '## Mercado\n- [ ] \n## Farmácia\n- [ ] \n## Casa\n- [ ] ' },
  { id: 'incidente', name: 'Análise de problema (5 porquês)', icon: '🔎', cover: 'cafe', body: '> ⚠️ O que aconteceu, quando e qual o impacto\n## 5 porquês\n1. Por quê? \n2. Por quê? \n3. Por quê? \n4. Por quê? \n5. Por quê? \n## Causa raiz\n\n## Plano de ação\n- [ ] ' },
  { id: 'estudo', name: 'Estudos', icon: '📚', cover: 'estrelas', body: '## O que aprendi\n\n<details><summary>Exemplo</summary>\n\n</details>\n## Dúvidas\n- [ ] ' },
  { id: '5w2h', name: 'Plano de ação 5W2H', icon: '🧩', cover: 'nuvens', body: '> 🧩 Problema ou objetivo do plano\n| O quê (What) | Por quê (Why) | Onde (Where) | Quando (When) | Quem (Who) | Como (How) | Quanto (How much) |\n|---|---|---|---|---|---|---|\n|  |  |  |  |  |  |  |\n|  |  |  |  |  |  |  |\n## Acompanhamento\n- [ ] ' },
  { id: 'a3', name: 'Relatório A3', icon: '🗂️', cover: 'cafe', body: '> 🗂️ Tema, dono e data\n## 1. Contexto\n\n## 2. Situação atual\n- \n## 3. Meta\n- \n## 4. Análise de causa\n- \n## 5. Contramedidas\n| Ação | Quem | Quando |\n|---|---|---|\n|  |  |  |\n## 6. Plano de implantação\n- [ ] \n## 7. Acompanhamento e resultados\n- ' },
  { id: 'ishikawa', name: 'Diagrama de Ishikawa (6M)', icon: '🐟', cover: 'nuvens', body: '> 🐟 Efeito (o problema): \n## Método\n- \n## Máquina\n- \n## Mão de obra\n- \n## Material\n- \n## Medida\n- \n## Meio ambiente\n- \n## Causa mais provável\n- \n## Próximos passos\n- [ ] ' },
]
