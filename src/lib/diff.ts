/** Diferença linha a linha entre duas versões (LCS), para comparar lado a lado. */
export type LinhaDiff = { tipo: 'igual' | 'saiu' | 'entrou'; texto: string }

export function diffLinhas(a: string, b: string): LinhaDiff[] {
  const A = a.split('\n'), B = b.split('\n')
  // textos enormes: compara só o começo para não travar
  if (A.length * B.length > 4e6) return [...A.map(t => ({ tipo: 'saiu' as const, texto: t })), ...B.map(t => ({ tipo: 'entrou' as const, texto: t }))]
  const n = A.length, m = B.length, L: Uint16Array[] = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1))
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1])
  const out: LinhaDiff[] = []
  let i = 0, j = 0
  while (i < n && j < m) {
    if (A[i] === B[j]) { out.push({ tipo: 'igual', texto: A[i] }); i++; j++ }
    else if (L[i + 1][j] >= L[i][j + 1]) out.push({ tipo: 'saiu', texto: A[i++] })
    else out.push({ tipo: 'entrou', texto: B[j++] })
  }
  while (i < n) out.push({ tipo: 'saiu', texto: A[i++] })
  while (j < m) out.push({ tipo: 'entrou', texto: B[j++] })
  return out
}

/** Duas colunas alinhadas: antes (esquerda) e agora (direita). */
export function ladoALado(d: LinhaDiff[]): { antes?: LinhaDiff; agora?: LinhaDiff }[] {
  const rows: { antes?: LinhaDiff; agora?: LinhaDiff }[] = []
  for (let k = 0; k < d.length;) {
    if (d[k].tipo === 'igual') { rows.push({ antes: d[k], agora: d[k] }); k++; continue }
    const sai: LinhaDiff[] = [], entra: LinhaDiff[] = []
    while (k < d.length && d[k].tipo !== 'igual') (d[k].tipo === 'saiu' ? sai : entra).push(d[k++])
    for (let x = 0; x < Math.max(sai.length, entra.length); x++) rows.push({ antes: sai[x], agora: entra[x] })
  }
  return rows
}
