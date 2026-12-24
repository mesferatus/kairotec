import { createPortal } from 'react-dom'
import { Ic } from './Ic'

const M = ['Método', 'Máquina', 'Mão de obra', 'Material', 'Medida', 'Meio ambiente']

/** Lê as seções 6M de uma página (## Método, ## Máquina…) e o efeito ("Efeito (o problema): …"). */
// eslint-disable-next-line react-refresh/only-export-components
export function lerIshikawa(md: string): { efeito: string; causas: Record<string, string[]> } | null {
  const causas: Record<string, string[]> = {}; let atual = ''
  for (const l of md.split('\n')) {
    const h = l.match(/^#{2,3}\s+(.+?)\s*$/)
    if (h) { atual = M.find(m => m.toLowerCase() === h[1].toLowerCase()) ?? ''; continue }
    const it = l.match(/^\s*[-*]\s+(.+)$/); if (atual && it?.[1].trim()) (causas[atual] ??= []).push(it[1].trim())
  }
  if (Object.keys(causas).length < 2 && !M.every(m => new RegExp(`^#{2,3}\\s+${m}\\s*$`, 'mi').test(md))) return null
  return { efeito: md.match(/Efeito[^:]*:\s*(.+)/i)?.[1]?.trim() || 'Efeito', causas }
}

/** Diagrama espinha de peixe desenhado a partir da página. */
export function IshikawaDiagrama({ dados, fechar }: { dados: NonNullable<ReturnType<typeof lerIshikawa>>; fechar: () => void }) {
  const W = 980, H = 520, meio = H / 2, x0 = 40, x1 = W - 210
  const cima = M.slice(0, 3), baixo = M.slice(3)
  const espinha = (m: string, i: number, topo: boolean) => {
    const x = x0 + 90 + i * ((x1 - x0 - 120) / 3), y = topo ? 70 : H - 70, cs = (dados.causas[m] ?? []).slice(0, 5)
    return <g key={m}>
      <line x1={x} y1={y} x2={x + 110} y2={meio} stroke="var(--muted)" strokeWidth={2} />
      <text x={x - 10} y={topo ? y - 14 : y + 26} fill="var(--accent)" fontWeight={800} fontSize={15}>{m}</text>
      {cs.map((c, k) => { const t = (k + 1) / (cs.length + 1), cx = x + 110 * t, cy = y + (meio - y) * t
        return <g key={k}><line x1={cx - 70} y1={cy} x2={cx} y2={cy} stroke="var(--line)" strokeWidth={1.5} /><text x={cx - 74} y={cy - 3} fill="var(--text)" fontSize={11.5} textAnchor="end">{c.length > 28 ? c.slice(0, 27) + '…' : c}</text></g> })}
    </g>
  }
  return createPortal(<div className="cita-esc-bg" onClick={fechar}><div className="cita-esc" style={{ width: 'min(1020px, 96vw)', maxHeight: '90vh' }} role="dialog" aria-label="Diagrama de Ishikawa" onClick={e => e.stopPropagation()}>
    <div className="row"><b style={{ flex: 1 }}><Ic n="fish" /> Diagrama de Ishikawa</b><button className="btn ghost sm" onClick={() => window.print()}><Ic n="printer" /> Imprimir</button><button className="btn ghost sm" onClick={fechar}>Fechar</button></div>
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto' }} role="img" aria-label={`Causas de ${dados.efeito}`}>
      <line x1={x0} y1={meio} x2={x1} y2={meio} stroke="var(--text)" strokeWidth={3} />
      <polygon points={`${x1},${meio - 10} ${x1 + 16},${meio} ${x1},${meio + 10}`} fill="var(--text)" />
      <rect x={x1 + 22} y={meio - 44} width={180} height={88} rx={12} fill="color-mix(in srgb, var(--accent) 16%, var(--card))" stroke="var(--accent)" />
      <foreignObject x={x1 + 28} y={meio - 40} width={168} height={80}><div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', display: 'grid', placeItems: 'center', height: '100%', textAlign: 'center', lineHeight: 1.25 }}>{dados.efeito}</div></foreignObject>
      {cima.map((m, i) => espinha(m, i, true))}{baixo.map((m, i) => espinha(m, i, false))}
    </svg>
    <small className="muted">O desenho sai das seções da página: edite os itens embaixo de cada “M” e abra de novo.</small>
  </div></div>, document.body)
}
