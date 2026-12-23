/** Word (.docx) → página editável: o mammoth lê o documento e aqui o HTML vira markdown do caderno. */
export function htmlParaMd(html: string): string {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html'), out: string[] = []
  const inline = (n: Node): string => {
    if (n.nodeType === Node.TEXT_NODE) return (n.textContent ?? '').replace(/\s+/g, ' ')
    if (!(n instanceof HTMLElement)) return ''
    const d = [...n.childNodes].map(inline).join('')
    switch (n.tagName) {
      case 'STRONG': case 'B': return d.trim() ? `**${d.trim()}**` : ''
      case 'EM': case 'I': return d.trim() ? `*${d.trim()}*` : ''
      case 'A': return n.getAttribute('href') ? `[${d}](${n.getAttribute('href')})` : d
      case 'BR': return '\n'
      default: return d
    }
  }
  const bloco = (n: Element, nivel = 0) => {
    const t = n.tagName
    if (/^H[1-6]$/.test(t)) out.push(`${'#'.repeat(Math.min(3, +t[1]))} ${inline(n).trim()}`, '')
    else if (t === 'P') { const x = inline(n).trim(); if (x) out.push(x, '') }
    else if (t === 'UL' || t === 'OL') {
      let k = 1
      for (const li of [...n.children].filter(c => c.tagName === 'LI')) {
        const txt = [...li.childNodes].filter(c => !(c instanceof HTMLElement && /^(UL|OL)$/.test(c.tagName))).map(inline).join('').trim()
        out.push(`${'  '.repeat(nivel)}${t === 'OL' ? `${k++}.` : '-'} ${txt}`)
        for (const sub of [...li.children].filter(c => /^(UL|OL)$/.test(c.tagName))) bloco(sub, nivel + 1)
      }
      if (!nivel) out.push('')
    } else if (t === 'TABLE') {
      const linhas = [...n.querySelectorAll('tr')].map(tr => [...tr.children].map(td => inline(td).trim().replace(/\|/g, '/')))
      if (linhas.length) { out.push(`| ${linhas[0].join(' | ')} |`, `|${linhas[0].map(() => '---').join('|')}|`, ...linhas.slice(1).map(l => `| ${l.join(' | ')} |`), '') }
    } else if (t === 'BLOCKQUOTE') out.push(`> ${inline(n).trim()}`, '')
    else [...n.children].forEach(c => bloco(c, nivel))
  }
  ;[...doc.body.firstElementChild!.children].forEach(c => bloco(c))
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim()
}

export async function docxParaMd(f: Blob): Promise<string> {
  const mammoth = await import('mammoth')
  const r = await (mammoth.default ?? mammoth).convertToHtml({ arrayBuffer: await f.arrayBuffer() })
  return htmlParaMd(r.value)
}
