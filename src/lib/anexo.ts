/*
 * Arquivo arrastado para a conversa da Kai: lê Excel, CSV, PDF ou texto no próprio aparelho
 * e devolve o texto (para o cérebro) e uma prévia formatada (para mostrar na hora).
 */
export interface Anexo { nome: string; texto: string; previa: string }

const LIMITE = 40000
const cel = (s: string) => String(s ?? '').replace(/\|/g, '/').replace(/\s+/g, ' ').trim().slice(0, 40)

/** Tabela em markdown com as primeiras linhas e colunas (exportado para testes). */
export function tabelaPrevia(rows: string[][], maxLin = 8, maxCol = 6): string {
  const cheias = rows.filter(r => r.some(c => String(c ?? '').trim()))
  if (!cheias.length) return ''
  const cols = Math.min(maxCol, Math.max(...cheias.map(r => r.length)))
  const linha = (r: string[]) => `| ${Array.from({ length: cols }, (_, i) => cel(r[i]) || ' ').join(' | ')} |`
  return [linha(cheias[0]), `|${' --- |'.repeat(cols)}`, ...cheias.slice(1, maxLin + 1).map(linha)].join('\n')
}

/** Resumo de uma tabela: tamanho, colunas e prévia (exportado para testes). */
export function resumoTabela(nome: string, rows: string[][]): Anexo {
  const cheias = rows.filter(r => r.some(c => String(c ?? '').trim()))
  const cab = (cheias[0] ?? []).map(cel).filter(Boolean)
  const texto = cheias.slice(0, 400).map(r => r.map(c => String(c ?? '').trim()).join('\t')).join('\n').slice(0, LIMITE)
  const previa = `📊 Li **${nome}**: ${Math.max(0, cheias.length - 1)} linhas e ${cab.length} colunas${cab.length ? ` (${cab.slice(0, 8).join(', ')}${cab.length > 8 ? '…' : ''})` : ''}.\n\n${tabelaPrevia(cheias)}${cheias.length > 9 ? `\n\n_…e mais ${cheias.length - 9} linhas._` : ''}`
  return { nome, texto, previa }
}

export async function lerAnexo(file: File): Promise<Anexo> {
  const nome = file.name, ext = nome.split('.').pop()?.toLowerCase() ?? ''
  if (file.size > 25 * 1024 * 1024) throw new Error('Arquivo grande demais (máximo 25 MB)')
  if (ext === 'xlsx' || ext === 'xlsm') {
    const { readXlsx } = await import('./sheet')
    return resumoTabela(nome, await readXlsx(file))
  }
  if (ext === 'csv' || ext === 'tsv') {
    const { parseTable } = await import('./sheet')
    return resumoTabela(nome, parseTable(await file.text()))
  }
  if (ext === 'pdf') {
    const { pdfText } = await import('./pdf')
    const { text, pages } = await pdfText(await file.arrayBuffer(), 40)
    const limpo = text.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim()
    if (!limpo) return { nome, texto: '', previa: `📄 **${nome}** (${pages} páginas) parece ser só imagem: não achei texto para ler. Dá para usar "Importar PDF" nas Notas, que lê por OCR.` }
    const trecho = limpo.slice(0, 500)
    return { nome, texto: limpo.slice(0, LIMITE), previa: `📄 Li **${nome}** (${pages} ${pages === 1 ? 'página' : 'páginas'}). Começa assim:\n\n> ${trecho.replace(/\n+/g, ' ')}${limpo.length > 500 ? '…' : ''}` }
  }
  if (/^(png|jpe?g|webp|bmp)$/.test(ext) || file.type.startsWith('image/')) {
    // foto de quadro, papel ou print: lê o texto (OCR) no próprio aparelho
    const { ocrImages } = await import('./pdf')
    const t = (await ocrImages([file])).replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, LIMITE)
    if (!t) return { nome, texto: '', previa: `🖼️ Não consegui ler texto em **${nome}**. Tente uma foto mais reta e com boa luz.` }
    return { nome, texto: t, previa: `🖼️ Li o texto de **${nome}**:\n\n> ${t.slice(0, 600).replace(/\n+/g, ' ')}${t.length > 600 ? '…' : ''}\n\nPosso transformar em tarefas (mande "tarefas") ou salvar como nota.` }
  }
  if (/^(txt|md|json|log|xml|html?)$/.test(ext) || file.type.startsWith('text/')) {
    const t = (await file.text()).slice(0, LIMITE)
    return { nome, texto: t, previa: `📝 Li **${nome}** (${t.split('\n').length} linhas).` }
  }
  throw new Error('Esse tipo de arquivo eu ainda não leio. Mande Excel (.xlsx), CSV, PDF, foto ou texto.')
}
