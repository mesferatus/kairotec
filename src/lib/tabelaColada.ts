/** Texto copiado de planilha (colunas separadas por tabulação) → HTML de tabela; null se não parece planilha. */
export function tsvParaTabela(txt: string): string | null {
  const linhas = txt.replace(/\r/g, '').replace(/\n+$/, '').split('\n')
  if (linhas.length < 2 || !linhas.every(l => l.includes('\t'))) return null
  const n = linhas[0].split('\t').length; if (n < 2 || linhas.some(l => Math.abs(l.split('\t').length - n) > 1)) return null
  const esc = (x: string) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  return '<table>' + linhas.map(l => '<tr>' + l.split('\t').map(c => `<td>${esc(c.trim())}</td>`).join('') + '</tr>').join('') + '</table>'
}
