import { Fragment, memo, type ReactNode } from 'react'
import { parseBlocks } from '../lib/markdown'
import { comIcones } from '../lib/comIcones'

/**
 * Markdown leve e seguro para as respostas da Kai (sem innerHTML):
 * títulos (#, ##, ###), listas (-, *, •, 1.), citações (>), blocos de código (```), tabelas com |,
 * linha (---) e, dentro do texto, **negrito**, *itálico*, ~~riscado~~, `código` e links http(s).
 */
export const Markdown = memo(function Markdown({ text, className }: { text: string; className?: string }) {
  return <div className={`md ${className ?? ''}`}>{blocks(text)}</div>
})

function blocks(text: string): ReactNode[] {
  return parseBlocks(text).map((b, k) => {
    switch (b.t) {
      case 'h': { const H = (`h${b.n + 2}`) as 'h3' | 'h4' | 'h5'; return <H key={k}>{inline(b.s)}</H> }
      case 'hr': return <hr key={k} />
      case 'code': return <pre key={k} data-lang={b.lang}><code>{b.s}</code></pre>
      case 'quote': return <blockquote key={k}>{b.linhas.map((l, j) => <Fragment key={j}>{j > 0 && <br />}{inline(l)}</Fragment>)}</blockquote>
      case 'ul': return <ul key={k}>{b.itens.map((s, j) => { const c = /^\[( |x|X)\]\s+/.exec(s); return <li key={j} className={c ? 'md-check' : undefined}>{c && <span aria-hidden>{comIcones(c[1] === ' ' ? '☐ ' : '☑ ')}</span>}{inline(c ? s.slice(c[0].length) : s)}</li> })}</ul>
      case 'ol': return <ol key={k} start={b.inicio}>{b.itens.map((s, j) => <li key={j}>{inline(s)}</li>)}</ol>
      case 'table': return <div key={k} className="md-table"><table><thead><tr>{b.cab.map((c, j) => <th key={j}>{inline(c)}</th>)}</tr></thead>
        <tbody>{b.linhas.map((r, j) => <tr key={j}>{r.map((c, x) => <td key={x}>{inline(c)}</td>)}</tr>)}</tbody></table></div>
      default: return <p key={k}>{b.linhas.map((l, j) => <Fragment key={j}>{j > 0 && <br />}{inline(l)}</Fragment>)}</p>
    }
  })
}

const INLINE = /(`[^`]+`)|(\*\*[^*]+\*\*|__[^_]+__)|(~~[^~]+~~)|(\*[^*\s][^*]*\*|\b_[^_\s][^_]*_\b)|(\[[^\]]+\]\(https?:\/\/[^\s)]+\))|(https?:\/\/[^\s<>()]+[^\s<>().,;:!?'"])/

/** Formatação dentro da linha. */
function inline(s: string): ReactNode[] {
  const out: ReactNode[] = []
  let rest = s, k = 0
  while (rest) {
    const m = rest.match(INLINE)
    if (!m || m.index === undefined) { out.push(rest); break }
    if (m.index) out.push(rest.slice(0, m.index))
    const tok = m[0]
    if (m[1]) out.push(<code key={k++}>{tok.slice(1, -1)}</code>)
    else if (m[2]) out.push(<strong key={k++}>{inline(tok.slice(2, -2))}</strong>)
    else if (m[3]) out.push(<del key={k++}>{inline(tok.slice(2, -2))}</del>)
    else if (m[4]) out.push(<em key={k++}>{inline(tok.slice(1, -1))}</em>)
    else if (m[5]) { const [, rot, url] = tok.match(/^\[([^\]]+)\]\((.+)\)$/)!; out.push(<a key={k++} href={url} target="_blank" rel="noreferrer noopener">{inline(rot)}</a>) }
    else out.push(<a key={k++} href={tok} target="_blank" rel="noreferrer noopener">{tok}</a>)
    rest = rest.slice(m.index + tok.length)
  }
  return out
}
